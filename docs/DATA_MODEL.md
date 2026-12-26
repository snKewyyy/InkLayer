# 数据约定草案 v1

这是 M03 的实现依据，尚无已发布工程。存档扩展名为 `.inklayer.json`。下例展示有底图和一个文本框的工程，底图二进制由打开时重新关联。

```json
{
  "schemaVersion": 1,
  "id": "project-01",
  "name": "灯塔",
  "canvas": { "width": 1024, "height": 1536 },
  "backgroundId": "image-01",
  "assets": [
    { "id": "image-01", "kind": "image", "fileName": "lighthouse.png", "width": 1024, "height": 1536 }
  ],
  "layers": [
    {
      "id": "text-01", "type": "text", "name": "独白",
      "visible": true, "locked": false, "opacity": 1,
      "centerX": 275, "bottom": 90, "width": 500, "rotation": 0,
      "text": "灯塔亮了。\n我们回去吧。",
      "style": {
        "fontFamily": "sans-serif", "fontWeight": 700, "fontSize": 42,
        "fill": "#CEB465", "letterSpacing": 1, "lineHeight": 62, "align": "center"
      }
    }
  ]
}
```

## 坐标与图层

- 画布以方向校正后的原图左上为原点，向右、向下为正。长度与行高用原图像素，允许小数。缩放 s 大于零，屏幕位置等于原图位置乘 s 加视口平移量。指针先减画布容器偏移，再逆变换。50% 下拖动 10 个 CSS 像素应移动 20 个原图像素。
- 文本框锚点是旋转前的底边中心，位置为 (centerX, canvas.height − bottom)。高度按行数乘 lineHeight，再加上手动换行次数乘 paragraph，包含显式空行。旋转绕锚点顺时针，单位为度。样例左边界 25，两行时顶边 1322。描边和阴影不参与断行。
- layers 从底向顶排列，不含底图。锁定只限制编辑，隐藏则不参与导出。样式按值保存，修改预设不能追溯改变旧工程。差分复制生成新 ID，图像资源可共享，文字和样式独立。

## 存储边界

未导图时当前工程为空。选中项、缩放、平移、历史、临时输入和解码对象只在会话内。IndexedDB 可在本机按资产 ID 保存 Blob。便携 JSON 不包含原图、字体文件、绝对路径或对象 URL，打开时提示重新关联缺失资源，校验尺寸，缺字体明确提示，禁止静默替换后导出。

导入前检查版本、数组规模、字符串长度、有限数值、正尺寸、唯一 ID、引用一致性、颜色和枚举。透明度限定 0 到 1。拒绝未知高版本并保留当前工程。旧版迁移先处理副本，完整校验通过再切换。
