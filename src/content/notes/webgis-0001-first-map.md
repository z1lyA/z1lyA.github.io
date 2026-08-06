---
title: '0805 学习笔记：搭一张可交互的基础地图'
description: '第一节 WebGIS 课的学习记录：从零跑通一个 Leaflet 交互地图，并顺着代码把箭头函数、键-值结构、回调、查表这几个 JavaScript 概念拆明白。'
pubDate: 2026-08-05
tags: ['WebGIS', 'Leaflet', 'JavaScript基础']
---

> 跟着第一节课，从零跑通一个 Leaflet 交互地图，顺便把里面串着的几个 JS 概念拆清楚。

## 概念理解

### 基础概念学习

做网页，本质上是在"搭一个能看的、能动的页面"。三件基础工具各管一层：

- **HTML** —— 描述页面的**结构布局**：决定哪里是标题、哪里是段落、哪里放一张图，相当于房子的框架。
- **CSS** —— 描述页面的**样式**：管颜色、字号、间距、位置，相当于给框架刷漆、摆家具，让它好看。
- **JavaScript** —— 描述页面的**行为**：管"点了之后发生什么""数据怎么动态加载"，相当于让房子通了电、能开灯关门。

到了 WebGIS 这一层，一张地图也由两层叠出来：

- **底图瓦片（tiles）**：一张张预先切好的地图图片，按缩放级别拼起来，构成能平移缩放的底图。
- **矢量数据层（GeoJSON 等）**：点 / 线 / 面这样的地理要素——比如你这次放的 4 个 POI，想怎么标、怎么弹窗都由它决定。

### JavaScript 语法补充

下面这段代码是本次的核心：加载 GeoJSON 数据文件，渲染成圆点，并给每个点绑定一个弹窗。

```
fetch('data.geojson')
            .then(res=>res.json())
            .then(data=>{
                L.geoJSON(data,{
                    pointToLayer:(feature,latlng)=>L.circleMarker(latlng,{
                        radius:8,
                        color:'#2563eb'
                    }),
                    onEachFeature:(feature,layer)=>{
                        layer.bindPopup('<b>'+feature.properties.name+'</b><br>'+feature.properties.type);
                    }
                }).addTo(map);
            });
```

以此代码块为例，里面串起了三个关键概念：**箭头函数**、**键-值结构**、**回调**。下面逐个拆开。

---

#### 箭头函数

```
(feature, latlng) => L.circleMarker(latlng, { radius: 8, color: '#2563eb' })
```

箭头函数是**匿名函数的简写形式**，把 `function (原料) { return 加工 }` 压缩成 `(原料) => 加工`。本质就是：**（原料）=> { 加工 → 成品 }**。

以这里的函数为例：

- `(feature, latlng)` 是 Leaflet 在调用时**临时传入**的两个变量——`feature` 是当前这个地理要素，`latlng` 是它的坐标。
- `=>` 右边的"加工"是调用 `L.circleMarker(latlng, {...})`，把坐标画成一个蓝色圆点并返回。

关键一点：箭头函数可以**像普通值一样被传出去**（比如塞进 `pointToLayer` 这个键里）。这正是它能写进"键-值结构"的原因——这一点下面马上讲。

#### 键-值结构

```
{
    radius: 8,
    color: '#2563eb'
}
```

键-值结构就是 JavaScript 里的 **对象（object）**，属于一种映射结构，和 Python 里的字典一个意思：用一个"名字"（键）去对应一个"内容"（值）。

其中，**值可以是函数**——也就是上面箭头函数那一节说的：

```
pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
    radius: 8,
    color: '#2563eb'
}),
```

值**也可以是另一个对象**，于是就嵌套出新的键-值结构。比如 GeoJSON 的数据本身就是层层嵌套的对象：

```
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "name": "图书馆", "type": "学习" },
      "geometry": { "type": "Point", "coordinates": [121.478, 31.230] }
    }
  ]
}
```

这里键 `"properties"` 对应的值是 `{ "name": "图书馆", "type": "学习" }`——它反映的是**地理信息的层次性**：一个要素，先有"属性"，再细分"名字""类别"；坐标则单独放在 `geometry` 里。读 GeoJSON，本质上就是顺着这层嵌套一层层取值。

#### 回调函数

```
fetch('data.geojson')
            .then(res => res.json())
```

`.then(callback)` 接收一个回调函数，当 `fetch()` 返回的 **Promise** 完成（也就是数据文件成功拿回来）之后，再执行这个函数。

此处的回调函数为：

```
res => res.json()
```

其中：

- 函数以箭头函数的形式写出，`res` 是一个**临时变量**，用来接收 `fetch()` 返回的**响应对象（Response）**。
- `res.json()` 调用了 **Response** 对象的方法，把响应里的数据解析成 JavaScript 对象，交给后面的 `.then(data => {...})` 继续使用。

一句话：回调就是"**先答应一件事，等条件满足了再回过头来做**"——网络请求要时间，所以把"拿到数据后怎么办"写成回调，挂在那儿等。

#### 查表

```
const colors = { 学习: '#2563eb', 运动: '#f59e0b', 生活: '#16a34a' };
const color = colors[feature.properties.type] || '#16a34a';
```

`object[键]` 用**方括号**按"键"动态查值（区别于 `object.键` 那种写死的写法）。

拆开看：

- `feature.properties.type` 从 GeoJSON 里取出**当前这个点**的类别字符串，比如 `"学习"`。
- `colors[...]` 拿这个类别去表 `colors` 里找对应的颜色。
- `||` 是**逻辑或**：左边为假（没找到 / `undefined`）时，就兜底用右边的 `'#16a34a'`，防止某个类别没在表里时颜色丢失。

这就是为什么你能用"类别"自动决定"颜色"——本质是一次**运行时查表**。

---

## 动手记录

建好目录后新建 `index.html`，把上面的代码抄进去边写边消化；遇到报错就按 **F12 打开开发者工具**看控制台，对着红色报错一行行改。

## 收获

- **Leaflet 样式 / 脚本加载不出来**：多半是 CDN 链接问题，把引入脚本换成 `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js`（样式对应 `leaflet.css`）即可。

## 反思

- 应养成"**边学边问、边想边记**"的多重学习范式，而不是抄完代码就过。
- 这一节的**主资源（讲师讲义）还没认真读**，概念是先跟着代码反推的，下一步要回去补全原理。
