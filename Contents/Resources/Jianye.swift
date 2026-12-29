// Build from Contents/Resources with swiftc -O -target arm64-apple-macosx13.0 Jianye.swift -o ../MacOS/Jianye
// Then sign the bundle with codesign --force --sign - ../..
import AppKit
import WebKit
import PDFKit
import UniformTypeIdentifiers
import ImageIO

struct AppError: LocalizedError {
    let errorDescription: String?
    init(_ message: String) { errorDescription = message }
}

let files = FileManager.default
// Keep the app and its editable data together, outside the signed bundle.
let home = Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("资料", isDirectory: true)
let assets = home.appendingPathComponent("素材", isDirectory: true)
let workspace = home.appendingPathComponent("简历.json")
let resources = Bundle.main.resourceURL!
typealias Object = [String: Any]

func setup() throws {
    try files.createDirectory(at: assets, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
}
func fileURL(_ key: String) throws -> URL {
    let parts = key.split(separator: ".", omittingEmptySubsequences: false)
    guard parts.count == 2, UUID(uuidString: String(parts[0])) != nil,
          parts[1].range(of: "^[a-z0-9]{1,12}$", options: .regularExpression) != nil
    else { throw AppError("无效的素材编号") }
    return assets.appendingPathComponent(key)
}
func picture(_ url: URL, size: Int) throws -> CGImage {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let cg = CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: size
          ] as CFDictionary) else { throw AppError("无法读取图片「\(url.lastPathComponent)」") }
    return cg
}
func validatePDF(_ url: URL) throws -> PDFDocument {
    guard let doc = PDFDocument(url: url), !doc.isLocked, doc.pageCount > 0
    else { throw AppError("请使用未加密且可正常打开的 PDF") }
    return doc
}
func importFile(_ url: URL, photo: Bool) throws -> Object {
    let pdf = !photo && url.pathExtension.lowercased() == "pdf"
    if pdf { _ = try validatePDF(url) }
    else { _ = try picture(url, size: 256) }
    let ext = url.pathExtension.lowercased()
    let key = UUID().uuidString + "." + (ext.isEmpty ? "image" : ext)
    let dest = try fileURL(key)
    try files.copyItem(at: url.resolvingSymlinksInPath(), to: dest)
    return ["key":key, "name":url.lastPathComponent, "pdf":pdf]
}
func thumbnail(_ key: String) throws -> String {
    let url = try fileURL(key)
    let cg = try picture(url, size: 960)
    let bmp = NSBitmapImageRep(cgImage: cg)
    guard let data = bmp.representation(using: .png, properties: [:]) else { throw AppError("无法解码照片") }
    return "data:image/png;base64," + data.base64EncodedString()
}

// A user can also put their own files in this folder. Only clean up files
// owned by this workspace or imported by this session, after undo is closed.
func referencedAssets(_ db: Object) -> Set<String>? {
    guard db["schema"] as? Int == 1, let photos = db["photos"] as? [Object],
          let items = db["items"] as? [Object] else { return nil }
    let pictures = photos.compactMap { $0["file"] as? Object }
    let attachments = items.flatMap { ($0["files"] as? [Object]) ?? [] }
    return Set((pictures + attachments).compactMap { $0["key"] as? String })
}

func cleanAssets(_ managed: Set<String>) {
    guard let data = try? Data(contentsOf: workspace),
          let db = try? JSONSerialization.jsonObject(with: data) as? Object,
          let active = referencedAssets(db) else { return }
    for name in managed.subtracting(active) {
        guard let url = try? fileURL(name),
              (try? url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true else { continue }
        try? files.removeItem(at: url)
    }
}

@MainActor
final class PDFExporter: NSObject, WKNavigationDelegate {
    let web: WKWebView
    var loaded: CheckedContinuation<Void, Error>?
    let paper = CGRect(x: 0, y: 0, width: 210 * 72 / 25.4, height: 297 * 72 / 25.4)
    init(width: CGFloat) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        web = WKWebView(frame: CGRect(x: 0, y: 0, width: width, height: 1123), configuration: config)
        super.init()
        web.navigationDelegate = self
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded?.resume(); loaded = nil
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        loaded?.resume(throwing: error); loaded = nil
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        loaded?.resume(throwing: error); loaded = nil
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loaded?.resume(throwing: AppError("排版进程已退出，请重试")); loaded = nil
    }
    func render(html: String, extra: [String]) async throws -> Data {
        let css = try String(contentsOf: resources.appendingPathComponent("paper.css"), encoding: .utf8)
        let page = """
        <!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
        <style>html, body {margin:0;padding:0;background:white}\(css)</style><body>\(html)</body>
        """
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
            loaded = continuation
            web.loadHTMLString(page, baseURL: nil)
        }
        let result = try await web.callAsyncJavaScript("""
        await document.fonts.ready;
        await Promise.all([...document.images].map(img => img.decode()));
        return [...document.querySelectorAll('body > .sheet')].map(p => {
          const r = p.getBoundingClientRect(); return [r.x, r.y, r.width, r.height];
        });
        """, arguments: [:], in: nil, contentWorld: .page)
        guard let rects = result as? [[Double]], !rects.isEmpty else { throw AppError("未找到简历页面") }
        let data = NSMutableData()
        let meta = [kCGPDFContextCreator as String: "简页"] as CFDictionary
        var box = paper
        guard let consumer = CGDataConsumer(data: data as CFMutableData), let ctx = CGContext(consumer: consumer, mediaBox: &box, meta)
        else { throw AppError("无法创建 PDF") }
        for r in rects {
            let cfg = WKPDFConfiguration()
            cfg.rect = CGRect(x: r[0], y: r[1], width: r[2], height: r[3])
            let raw = try await web.pdf(configuration: cfg)
            guard let provider = CGDataProvider(data: raw as CFData),
                  let page = CGPDFDocument(provider)?.page(at: 1)
            else { throw AppError("无法生成简历页面") }
            ctx.beginPDFPage(nil)
            ctx.saveGState()
            ctx.concatenate(page.getDrawingTransform(.mediaBox, rect: paper, rotate: 0, preserveAspectRatio: true))
            ctx.drawPDFPage(page)
            ctx.restoreGState()
            ctx.endPDFPage()
        }
        for key in extra {
            let url = try fileURL(key)
            if url.pathExtension == "pdf" {
                let doc = try validatePDF(url)
                for index in 0..<doc.pageCount {
                    guard let page = doc.page(at: index)?.pageRef else { throw AppError("无法读取附件页面") }
                    ctx.beginPDFPage(nil)
                    ctx.saveGState()
                    ctx.concatenate(page.getDrawingTransform(.cropBox, rect: paper, rotate: 0, preserveAspectRatio: true))
                    ctx.drawPDFPage(page)
                    ctx.restoreGState()
                    ctx.endPDFPage()
                }
            } else {
                let image = try picture(url, size: 3600)
                let w = CGFloat(image.width), h = CGFloat(image.height)
                let s = min((paper.width - 40) / w, (paper.height - 40) / h)
                ctx.beginPDFPage(nil)
                ctx.interpolationQuality = .high
                ctx.draw(image, in: CGRect(x: (paper.width - w*s)/2, y: (paper.height - h*s)/2, width: w*s, height: h*s))
                ctx.endPDFPage()
            }
        }
        ctx.closePDF()
        return data as Data
    }
}

@MainActor
final class Application: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var canClean = false
    var managedAssets = Set<String>()
    var exporting = false
    var previews: [NSWindow] = []

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.appearance = NSAppearance(named: .aqua)
        let menu = NSMenu()
        func section(_ title: String) -> NSMenu {
            let m = NSMenu(title: title)
            menu.addItem(withTitle: title, action: nil, keyEquivalent: "").submenu = m
            return m
        }
        let app = section("简页")
        app.addItem(withTitle: "隐藏简页", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "退出简页", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let file = section("文件")
        for (title, key, action) in [("新建简历","n","new"),("复制当前简历","d","duplicate"),("导出 PDF","p","export")] {
            let item = file.addItem(withTitle: title, action: #selector(command(_:)), keyEquivalent: key)
            item.representedObject = action
            item.target = self
        }
        file.addItem(.separator())
        file.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        let editing = section("编辑")
        for (title, key, action) in [("撤销","z","undo:"),("重做","Z","redo:"),("剪切","x","cut:"),("复制","c","copy:"),("粘贴","v","paste:"),("全选","a","selectAll:")] {
            editing.addItem(withTitle: title, action: NSSelectorFromString(action), keyEquivalent: key)
        }
        let windows = section("窗口")
        windows.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: "缩放", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        NSApp.windowsMenu = windows
        NSApp.mainMenu = menu

        let screen = NSScreen.main?.visibleFrame ?? CGRect(x:0, y:0, width:1360, height:900)
        let frame = NSRect(x:0, y:0, width: min(1460, screen.width * 0.95), height: min(1040, screen.height * 0.95))
        window = NSWindow(contentRect: frame, styleMask:[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView], backing: .buffered, defer: false)
        window.title = "简页"
        window.isReleasedWhenClosed = false
        window.minSize = NSSize(width: 920, height: 610)
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.titlebarSeparatorStyle = .none
        window.delegate = self
        window.center()
        window.setFrameAutosaveName("JianyeWindow")
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "local")
        web = WKWebView(frame: window.contentView!.bounds, configuration: cfg)
        web.navigationDelegate = self
        web.autoresizingMask = [.width, .height]
        window.contentView = web
        web.loadFileURL(resources.appendingPathComponent("index.html"), allowingReadAccessTo: resources)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
    @objc func command(_ sender: NSMenuItem) {
        guard let action = sender.representedObject as? String, window.isKeyWindow else { return }
        web.callAsyncJavaScript("window.menuAction(action)", arguments: ["action":action], in: nil, in: .page, completionHandler: nil)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) {
        if canClean { cleanAssets(managedAssets) }
    }
    func windowWillClose(_ notification: Notification) {
        if let target = notification.object as? NSWindow {
            if target == window { for preview in previews { preview.close() } }
            else { previews.removeAll { $0 == target } }
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = navigationAction.request.url
        decisionHandler(url?.isFileURL == true && url?.path == resources.appendingPathComponent("index.html").path ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
    func pickFiles(_ photo: Bool) async throws -> [Object] {
        let panel = NSOpenPanel()
        panel.title = photo ? "选择证件照" : "选择证明材料"
        panel.prompt = "导入"
        panel.allowsMultipleSelection = true
        panel.allowedContentTypes = photo ? [.image] : [.image, .pdf]
        guard await panel.beginSheetModal(for: window) == .OK else { return [] }
        try setup()
        var imported: [Object] = []
        do {
            for url in panel.urls { imported.append(try importFile(url, photo: photo)) }
        } catch {
            for file in imported {
                if let key = file["key"] as? String, let url = try? fileURL(key) { try? files.removeItem(at: url) }
            }
            throw error
        }
        managedAssets.formUnion(imported.compactMap { $0["key"] as? String })
        return imported
    }
    func preview(_ url: URL, _ title: String) throws {
        let doc: PDFDocument
        if url.pathExtension == "pdf" { doc = try validatePDF(url) }
        else {
            let img = try picture(url, size: 3200)
            guard let page = PDFPage(image: NSImage(cgImage: img, size: .zero)) else { throw AppError("无法预览此图片") }
            doc = PDFDocument()
            doc.insert(page, at: 0)
        }
        let view = PDFView(frame: NSRect(x:0,y:0,width:660,height:min(800, (window.screen?.visibleFrame.height ?? 860)-90)))
        view.document = doc
        view.autoScales = true
        view.displayMode = .singlePageContinuous
        let win = NSWindow(contentRect: view.frame, styleMask:[.titled,.closable,.resizable,.miniaturizable], backing:.buffered, defer:false)
        win.isReleasedWhenClosed = false
        win.delegate = self
        win.title = title
        win.contentView = view
        win.center()
        previews.append(win)
        win.makeKeyAndOrderFront(nil)
    }
    func export(_ request: Object) async throws -> Bool {
        guard !exporting, let html = request["html"] as? String else { throw AppError("请稍候再试") }
        exporting = true
        defer { exporting = false }
        let panel = NSSavePanel()
        panel.title = "导出 PDF"
        panel.allowedContentTypes = [.pdf]
        panel.nameFieldStringValue = ((request["name"] as? String) ?? "简历").replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-") + ".pdf"
        panel.canCreateDirectories = true
        guard await panel.beginSheetModal(for: window) == .OK, let dest = panel.url else { return false }
        let result = try await PDFExporter(width: 794).render(html: html, extra: request["extra"] as? [String] ?? [])
        try result.write(to: dest, options: .atomic)
        return true
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let obj = message.body as? Object, let action = obj["action"] as? String else { reply(nil, "请求无效"); return }
        let key = obj["key"] as? String ?? ""
        do {
            switch action {
            case "load":
                canClean = false
                if files.fileExists(atPath: workspace.path) {
                    let data = try Data(contentsOf: workspace)
                    guard let json = String(data: data, encoding: .utf8),
                          let db = try? JSONSerialization.jsonObject(with: data) as? Object,
                          let keys = referencedAssets(db) else { throw AppError("无法读取「资料」中的简历.json，请检查文件是否完整。") }
                    managedAssets.formUnion(keys)
                    canClean = true
                    reply(json, nil)
                } else {
                    if files.fileExists(atPath: assets.path),
                       try files.contentsOfDirectory(atPath: assets.path).contains(where: { !$0.hasPrefix(".") }) {
                        throw AppError("找到了素材，但缺少简历.json。请把原数据文件放回「资料」文件夹再打开简页。")
                    }
                    reply("", nil)
                }
            case "save":
                guard let json = obj["data"] as? String else { throw AppError("没有可保存的内容") }
                canClean = false
                try setup()
                try Data(json.utf8).write(to: workspace, options: .atomic)
                canClean = true
                reply(true, nil)
            case "folder":
                try setup()
                NSWorkspace.shared.open(home)
                reply(true, nil)
            case "thumbnail":
                reply(try thumbnail(key), nil)
            case "preview":
                try preview(fileURL(key), obj["name"] as? String ?? "素材")
                reply(true, nil)
            case "pick", "export", "download":
                Task {
                    do {
                        if action == "pick" { reply(try await pickFiles(obj["photo"] as? Bool == true), nil) }
                        else if action == "export" { reply(try await export(obj), nil) }
                        else {
                            let src = try fileURL(key)
                            let panel = NSSavePanel()
                            panel.nameFieldStringValue = obj["name"] as? String ?? src.lastPathComponent
                            if await panel.beginSheetModal(for: window) == .OK, let dest = panel.url {
                                try Data(contentsOf: src, options: .mappedIfSafe).write(to: dest, options: .atomic)
                                reply(true, nil)
                            } else { reply(false, nil) }
                        }
                    } catch { reply(nil, error.localizedDescription) }
                }
            default: throw AppError("操作无效")
            }
        } catch { reply(nil, error.localizedDescription) }
    }
}

MainActor.assumeIsolated {
let app = NSApplication.shared
let delegate = Application()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
}
