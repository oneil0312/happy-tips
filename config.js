// 網站設定：只要改這個檔案，不用動其他程式。
window.TIPS_CONFIG = {
  // Google 試算表「發布到網路」後拿到的 CSV 網址，貼在引號中間。
  // 例如："https://docs.google.com/spreadsheets/d/e/2PACX-xxxx/pub?gid=0&single=true&output=csv"
  // 留空的話，網站會顯示示範資料。
  sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQ5zV8Jsb_CSHRToEzhue7fhzvdob4QJACNmIDEJTX793MUc8oN1flAhzF0z1MOa1xsZLmu7kX3NWYP/pub?gid=0&single=true&output=csv",

  // 搜尋同義詞：同一組裡的詞會互相找得到。
  // 例如打「失眠」，也會找有「睡覺」「休息」或 #睡覺 標籤的 tips。
  // 想加新的詞，就加進某一組；想加新的一組，就照格式多寫一行。
  searchWords: [
    ["睡覺", "失眠", "睡不著", "睡眠", "入睡", "好睡", "熬夜", "休息", "很累", "眼罩", "耳塞"],
    ["紓壓", "舒壓", "放鬆", "壓力", "焦慮", "心情不好", "難過", "煩", "療癒", "厭世"],
    ["美食", "吃", "餓", "好吃", "甜點", "鬆餅", "早餐", "宵夜", "零食"],
    ["喝酒", "酒", "喝一杯", "調酒", "微醺", "高粱", "啤酒", "酒譜"],
    ["動畫", "影片", "追劇", "卡通", "電影", "無聊", "好笑", "迷因", "netflix", "youtube"],
    ["音樂", "歌", "專輯", "聽歌", "歌手"],
    ["小物", "好物", "買", "禮物", "小東西", "清潔", "打掃"],
    ["旅行", "旅遊", "出國", "出去玩", "飯店"],
    ["學習", "知識", "電子報", "新聞", "ai", "學東西", "看書"],
    ["喝酒", "酒吧", "bar", "小酌"],
    ["音樂", "電台", "廣播", "radio"],
  ],

  // 收聽平台連結，會出現在網頁最下面。不需要的就刪掉那一行。
  listenLinks: [
    // { name: "Apple Podcasts", url: "https://..." },
    // { name: "Spotify", url: "https://..." },
  ],
};
