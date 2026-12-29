<h1 align="center">
  <img src="docs/icon.png" width="52" align="absmiddle" alt=""> 简页
</h1>

<p align="center">
  <strong>macOS 离线简历编辑器</strong><br>
  复用经历，实时排版，导出 A4 PDF。
</p>

<p align="center">
  <a href="https://github.com/Tsinghua9/Jianye/releases/tag/v1.0.1"><img src="docs/download.svg" width="304" alt="下载 v1.0.1，适用于 Apple Silicon 和 macOS 13+"></a>
</p>

![用内置的虚构简历演示简页。显示「论文发表」模块，切换到「左右分栏」，调大字号，再把两页正文适配为一页并预览。](docs/demo.gif)

<p align="center">
  <a href="#下载与安装">安装说明</a> &nbsp;·&nbsp;
  <a href="#快速上手">快速上手</a> &nbsp;·&nbsp;
  <a href="#从源码构建">从源码构建</a>
</p>

## 一份素材库，多份简历

投产品岗时，把实习和项目经历放在前面。申请研究助理时，复制一份简历，显示论文、调整顺序。两个版本可以共用教育背景，也可以各自修改。

- **复用素材**　搜索已有经历，导入和裁切证件照，给奖项、证书或论文添加图片或 PDF 附件。
- **实时排版**　换模板时保留已选内容。调整配色、字体、字号、行距、模块间距和页边距，实时查看分页。
- **按需导出**　只导出简历正文，或勾选证明材料，追加到同一份 PDF 里。

### 四种内置模板

动图和预览均使用内置的虚构简历。点图查看整页。

| 经典简&NoBreak;约 | 清朗留&NoBreak;白 | 左右分&NoBreak;栏 | 学术雅&NoBreak;宋 |
| :---: | :---: | :---: | :---: |
| [![经典简约，蓝色标题与分隔线](docs/templates/classic.png)](docs/templates/classic.png) | [![清朗留白，居中页眉与圆形照片](docs/templates/minimal.png)](docs/templates/minimal.png) | [![左右分栏，左侧索引与右侧正文](docs/templates/column.png)](docs/templates/column.png) | [![学术雅宋，宋体正文与时间列](docs/templates/scholar.png)](docs/templates/scholar.png) |

## 下载与安装

v1.0.1 仅支持 **Apple Silicon Mac**，需要 **macOS 13.0 或更高版本**。此发布包不支持 Intel Mac。

> [!IMPORTANT]
> 发布包使用 **ad-hoc（临时）签名**，未经 Apple 公证。macOS 可能阻止直接打开。其他 Mac 上的安装和首次启动尚未验证。

1. **下载**　在 [v1.0.1 发布页](https://github.com/Tsinghua9/Jianye/releases/tag/v1.0.1) 的 **Assets** 中选择 [Jianye-macOS-arm64.zip](https://github.com/Tsinghua9/Jianye/releases/download/v1.0.1/Jianye-macOS-arm64.zip)。
2. **解压**　把 `简页.app` 放进可写的独立文件夹，例如 `~/简页/`。应用会在旁边创建「资料」文件夹。
3. **打开**　双击 `简页.app`。若系统拦截，请先核对下载来源，也可以[从源码构建](#从源码构建)。

## 快速上手

首次打开时，如果应用旁还没有「资料」文件夹，简页会载入内置示例。无需注册账号。

1. **新建或复制**　在左下角「简历夹」里选择「新建空白简历」<kbd>⌘N</kbd> 或「复制当前简历」<kbd>⌘D</kbd>。
2. **填写内容**　填写基本信息，进入「教育背景」「项目经历」等模块，点「新增内容」或「从素材库选择」。
3. **调整顺序**　拖动模块或条目排序，点眼睛图标控制模块是否显示。还可以用「添加模块」自定义栏目。
4. **检查版面**　先选「模板」，再到「排版」里微调。点右上角「预览」查看页数和分页位置。
5. **导出 PDF**　点「导出 PDF」<kbd>⌘P</kbd>。若可见条目带有附件，勾选要附上的文件，再选择保存位置。

> [!TIP]
> **只想改这一份？** 从「内容」编辑，改动只影响当前简历。从「素材库」编辑，所有引用这条素材的简历都会更新。选择「移出简历」会保留素材库中的原条目。

## 本地保存与备份

编辑表单后点「保存」。切换模板和调整排版会自动保存。等工具栏显示「已保存到本机」后，可通过「存储」→「打开资料文件夹」查看数据。

```text
简页/
├── 简页.app
└── 资料/
    ├── 简历.json  简历和素材信息
    └── 素材/      照片和附件副本
```

**备份时复制整个「资料」文件夹。** 迁移时先退出简页，再把 `简页.app` 和「资料」一起移动，保持二者同级。`简历.json` 以明文保存，简页没有内置云同步。

## 当前限制

- **文件格式**　目前只导出 A4 PDF，不支持导出 Word 文档。导入的 PDF 作为附件保存，无法自动转成可编辑的简历。
- **单页排版**　「适配为一页」会尝试缩小间距、页边距和字号。内容过多时仍需手动精简，附加的证明材料另起页。

## 从源码构建

构建目标为 Apple Silicon 和 macOS 13+。在装有 Xcode 或 Xcode Command Line Tools 的 Mac 上，确认 `git`、`swiftc`、macOS SDK 和 `codesign` 可用。

**获取源码**　已有源码可直接进入仓库根目录。

```sh
git clone https://github.com/Tsinghua9/Jianye.git
cd Jianye
```

**编译与签名**　在包含 `Contents/` 的目录运行以下命令。每次构建都会在主目录下新建独立文件夹，避免覆盖已有应用和资料。

```sh
(
  set -e
  out="$(mktemp -d "$HOME/Jianye-build.XXXXXX")"
  app="$out/简页.app"
  mkdir -p "$app/Contents/MacOS"
  cp Contents/Info.plist "$app/Contents/"
  cp -R Contents/Resources "$app/Contents/"
  swiftc -O -target arm64-apple-macosx13.0 \
    Contents/Resources/Jianye.swift -o "$app/Contents/MacOS/Jianye"
  codesign --force --sign - "$app"
  codesign --verify --strict --verbose "$app"
  printf '构建完成：%s\n' "$app"
)
```

终端最后会打印 `简页.app` 的路径。这里使用的也是 ad-hoc 签名，签名校验通过不代表经过 Apple 公证。
