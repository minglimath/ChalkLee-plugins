/* 素材库：四个库的定义与初始内容。
   数据来自原来的四个单页工具（教务话术库 / 生活妙招库 / 灵犀灵感库 / 学霸严选）。
   纯数据，不碰 DOM。挂到 window.LibraryData。 */
(function (global) {
  "use strict";

  var LIBRARIES = [
    {
      id: "scripts",
      name: "话术",
      accent: "#f97316",
      tagline: "家长沟通的现成说法",
      fields: { content: true, category: true, tags: true, links: false, favorite: true },
      labels: { title: "话术标题", content: "话术内容", category: "场景", tags: "标签", links: "链接" },
      hints: { title: "例：试听后 - 我要再考虑一下", content: "写下可以直接说出口的那句话", category: "例：价格异议" },
      copyAction: "复制话术",
      exportHeading: "# \u{1F4AC} 教务话术库",
      countUnit: "条话术",
      copyWithCategory: true
    },
    {
      id: "tips",
      name: "妙招",
      accent: "#10b981",
      tagline: "生活里的省事办法",
      fields: { content: true, category: true, tags: true, links: false, favorite: true },
      labels: { title: "妙招标题", content: "具体做法", category: "场景", tags: "标签", links: "链接" },
      hints: { title: "例：抽油烟机顽固油污", content: "材料、比例、时间，写清楚才用得上", category: "例：清洁技巧" },
      copyAction: "复制妙招",
      exportHeading: "# \u{1F9FA} 生活锦囊 · 妙招库",
      countUnit: "个妙招",
      copyWithCategory: true
    },
    {
      id: "ideas",
      name: "灵感",
      accent: "#f59e0b",
      tagline: "随时记下的闪光点",
      fields: { content: true, category: false, tags: false, links: false, favorite: false },
      labels: { title: "标题", content: "内容", category: "", tags: "", links: "" },
      hints: { title: "例：家长会开场", content: "想法、金句、一句能立刻用的话" },
      copyAction: "复制灵感",
      exportHeading: "# \u{1F4A1} 灵犀 · 灵感库",
      countUnit: "条灵感",
      copyWithCategory: false
    },
    {
      id: "materials",
      name: "严选",
      accent: "#6366f1",
      tagline: "资料清单，连链接一起发",
      fields: { content: true, category: false, tags: false, links: true, favorite: false },
      labels: { title: "资料名称", content: "备注", category: "", tags: "", links: "链接（每行一个）" },
      hints: { title: "例：二次函数专题讲义（打印版）", content: "用途、版本、打印方式", links: "https://..." },
      copyAction: "复制清单",
      exportHeading: "# \u{1F4DA} 学霸严选 · 资料清单",
      countUnit: "份资料",
      copyWithCategory: false
    }
  ];

  var SEEDS = {
  "scripts": [
    {
      "id": "1734567890123",
      "title": "试听后 - 我要再考虑一下",
      "content": "当然要考虑清楚。我可以多问一句，您主要是担心效果还是时间吗？",
      "category": "试听后",
      "tags": [
        "价格敏感",
        "低龄家长"
      ],
      "links": [],
      "isFavorite": false,
      "useCount": 12,
      "lastUsedAt": 1734580000000,
      "createdAt": 1734567890123,
      "updatedAt": 1734567890123
    },
    {
      "id": "1734567890124",
      "title": "价格异议 - 你们比其他机构贵",
      "content": "我们的老师都持有国际认证，且提供课后1v1答疑。折算到单次服务的有效时间，其实更划算。",
      "category": "价格异议",
      "tags": [
        "竞品对比",
        "价格敏感"
      ],
      "links": [],
      "isFavorite": true,
      "useCount": 25,
      "lastUsedAt": 1734680000000,
      "createdAt": 1734567890124,
      "updatedAt": 1734667890124
    },
    {
      "id": "1734567890125",
      "title": "试听感受一般",
      "content": "没关系，第一次接触有这种感觉很正常。一般上到第3节课孩子就会完全融入。",
      "category": "试听后",
      "tags": [
        "新用户",
        "低龄家长"
      ],
      "links": [],
      "isFavorite": false,
      "useCount": 8,
      "lastUsedAt": 1734500000000,
      "createdAt": 1734567890125,
      "updatedAt": 1734567890125
    },
    {
      "id": "1734567890126",
      "title": "请假处理 - 孩子生病",
      "content": "孩子身体要紧，好好休息。我帮您把课程顺延到下周三，您看这个时间方便吗？",
      "category": "请假处理",
      "tags": [
        "人文关怀",
        "灵活排课"
      ],
      "links": [],
      "isFavorite": true,
      "useCount": 30,
      "lastUsedAt": 1734700000000,
      "createdAt": 1734567890126,
      "updatedAt": 1734667890126
    },
    {
      "id": "1734567890127",
      "title": "续费提醒 - 课程即将到期",
      "content": "看到您的课程包还剩3节课了。最近孩子进步很大，要不要趁现在有活动帮孩子锁定下阶段名额？",
      "category": "续费提醒",
      "tags": [
        "限时优惠",
        "学习进度"
      ],
      "links": [],
      "isFavorite": false,
      "useCount": 15,
      "lastUsedAt": 1734600000000,
      "createdAt": 1734567890127,
      "updatedAt": 1734567890127
    }
  ],
  "tips": [
    {
      "id": "17963516224631",
      "title": "米饭煮多了解救法",
      "content": "趁热用保鲜膜分装包好，放入冷冻层（不是冷藏）。吃的时候微波炉加热2分钟，口感如新，粒粒分明。",
      "category": "家常菜",
      "tags": [
        "剩饭处理",
        "冷冻技巧",
        "懒人必备"
      ],
      "links": [],
      "isFavorite": true,
      "useCount": 18,
      "lastUsedAt": 1796351622463,
      "createdAt": 1796351622463,
      "updatedAt": 1796351622463
    },
    {
      "id": "17963516224632",
      "title": "抽油烟机顽固油污",
      "content": "小苏打+温水+洗洁精，按2:1:1混合成糊状。涂抹油污处静置15分钟，湿布一擦即净。",
      "category": "清洁技巧",
      "tags": [
        "省钱",
        "强力去污",
        "小苏打"
      ],
      "links": [],
      "isFavorite": false,
      "useCount": 27,
      "lastUsedAt": 1796265222463,
      "createdAt": 1796351622463,
      "updatedAt": 1796351622463
    },
    {
      "id": "17963516224633",
      "title": "风寒感冒姜枣茶",
      "content": "生姜5片+红枣3颗(去核)+红糖1块，加水煮15分钟。热饮发汗，适合初起畏寒。",
      "category": "小药方",
      "tags": [
        "食疗",
        "驱寒",
        "家庭常备"
      ],
      "links": [],
      "isFavorite": true,
      "useCount": 34,
      "lastUsedAt": 1796178822463,
      "createdAt": 1796351622463,
      "updatedAt": 1796351622463
    },
    {
      "id": "17963516224634",
      "title": "衣柜除湿防霉妙招",
      "content": "收集食品干燥剂/咖啡渣晒干装入纱布袋，放进抽屉角落。每月更换一次，吸湿又清香。",
      "category": "收纳整理",
      "tags": [
        "环保",
        "防霉",
        "废物利用"
      ],
      "links": [],
      "isFavorite": false,
      "useCount": 12,
      "lastUsedAt": 1796092422463,
      "createdAt": 1796351622463,
      "updatedAt": 1796351622463
    },
    {
      "id": "17963516224635",
      "title": "煎鱼不破皮秘诀",
      "content": "鱼身擦干水分，热锅冷油，油热后撒一层薄盐再下鱼。中火慢煎，定型后再翻面。",
      "category": "家常菜",
      "tags": [
        "烹饪技巧",
        "不粘锅",
        "实用"
      ],
      "links": [],
      "isFavorite": false,
      "useCount": 9,
      "lastUsedAt": 1796006022463,
      "createdAt": 1796351622463,
      "updatedAt": 1796351622463
    },
    {
      "id": "17963516224636",
      "title": "白衣服去黄渍",
      "content": "温水+食用小苏打+白醋（3:1），浸泡白衣30分钟，正常搓洗后暴晒。洁白如新。",
      "category": "清洁技巧",
      "tags": [
        "漂白",
        "低成本",
        "衣物护理"
      ],
      "links": [],
      "isFavorite": true,
      "useCount": 22,
      "lastUsedAt": 1795919622463,
      "createdAt": 1796351622463,
      "updatedAt": 1796351622463
    }
  ],
  "ideas": [
    {
      "id": "idea-1",
      "title": "进步回访的一句话",
      "content": "上次您说孩子做题容易漏步骤，这两次作业我专门盯着这一点，已经能自己写完整过程了。",
      "category": "",
      "tags": [],
      "links": [],
      "isFavorite": false,
      "useCount": 0,
      "lastUsedAt": 0,
      "createdAt": 0,
      "updatedAt": 0
    },
    {
      "id": "idea-2",
      "title": "家长会开场",
      "content": "今天不讲大道理，就讲三件您在家的确能做到的事。",
      "category": "",
      "tags": [],
      "links": [],
      "isFavorite": false,
      "useCount": 0,
      "lastUsedAt": 0,
      "createdAt": 0,
      "updatedAt": 0
    }
  ],
  "materials": [
    {
      "id": "material-1",
      "title": "二次函数专题讲义（打印版）",
      "content": "第 3 讲配套，正反面两张，A4 双面打印。",
      "category": "",
      "tags": [],
      "links": [
        "https://pan.baidu.com/s/1demo",
        "https://example.com/fangan.pdf"
      ],
      "isFavorite": false,
      "useCount": 0,
      "lastUsedAt": 0,
      "createdAt": 0,
      "updatedAt": 0
    }
  ]
};

  global.LibraryData = Object.freeze({ libraries: LIBRARIES, seeds: SEEDS });
})(typeof window !== "undefined" ? window : globalThis);
