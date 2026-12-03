/**
 * 粵語互動教程數據文件
 * ---------------------------------------------------------
 * 使用方式：
 * 1. 每新增一課，複製一份 lesson 對象貼到 lessons 陣列中即可。
 * 2. 封面插圖放入 images/ 文件夾，例如 coverImage: "images/lesson-01.png"
 * 3. 音頻文件放入 audio/ 文件夾，例如 audio: "audio/01/s1.mp3"
 * 4. 任何欄位若暫時未填，留空字串 "" 或空陣列 [] 都不會報錯。
 */

window.TEXTBOOK_DATA = {
  bookTitle: "粵語（香港話）教程",
  bookSubtitle: "互動聽說讀寫網頁版",

  lessons: [
    // ==================== 第 01 課（空模板示範） ====================
    {
      id: 1,
      part: "上編",
      title: "介紹",
      pinyinTitle: "Gai3 xiu6",

      // 【封面插圖預留】填入圖片路徑如 "images/lesson-01.png"，留空則顯示插圖預留框
      coverImage: "",

      // 扉頁引句（點擊封面氣泡即可播放）
      leadSentence: {
        cantonese: "（待填：扉頁粵語引句）",
        pinyin: "（待填：引句拼音）",
        mandarin: "（待填：普通話釋義）",
        audio: "" // 例如: "audio/01/lead.mp3"
      },

      // 一、課文與普通話對譯（每條點擊播放對應音頻）
      dialogues: [
        {
          cantonese: "我哋 初次 见面，認識 一下 先",
          pinyin: "Ngo⁵dei⁶ co¹qi³ gin³min⁶，ying⁶xig¹ yed¹ ha⁵ xin¹.",
          mandarin: "我們初次見面，先認識一下。",
          audio: "audio/1-1.mp3|5.5|9.5" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "你 貴 姓 呀？",
          pinyin: "Nei⁵ guei³ xing³ a³",
          mandarin: "您贵姓？",
          audio: "audio/1-1.mp3|10|11.5"
        },
        {
          cantonese: "呢 位 先生 貴 姓 呀？",
          pinyin: "Ni¹ wei² xin¹sang¹ guei³ xing³ a³",
          mandarin: "這位先生貴姓？",
          audio: "audio/1-1.mp3|11.5|14.5" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "嗰 位 小姐 係 邊 個 呀？",
          pinyin: "Go² wei² xiu²ze² hei⁶ bin¹ go³ a³",
          mandarin: "那位小姐是谁？",
          audio: "audio/1-1.mp3|15|17" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "佢 叫 乜 嘢 名 呀？",
          pinyin: "Keu⁵ giu³ med¹ye⁵ meng² a³",
          mandarin: "他叫什麽名字？",
          audio: "audio/1-1.mp3|18|20.5" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "我 姓 王，係 三 畫 王，嗰 個 “王”。",
          pinyin: "Ngo⁵ xing³ Wong⁴，hei⁶ sam¹ wag⁶ Wong⁴，go² go³ “Wong⁴”.",
          mandarin: "我姓王，是三横王的“王”。",
          audio: "audio/1-1.mp3|21|25" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "佢 姓 黄，係 黃 河 嘅 “黃”。",
          pinyin: "Keu⁵ xing³ Wong⁴，hei⁶ Wong⁴ Ho⁴ ge³ “Wong⁴”.",
          mandarin: "他姓黄，是黄河的“黄”。",
          audio: "audio/1-1.mp3|25.5|28" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "我 嚟 自我 介紹 一下 啦。",
          pinyin: "Ngo⁵ lei⁴ ji⁶ngo⁵ gai³xiu⁶ yed¹ha⁵ la¹.",
          mandarin: "我來自我介紹一下。",
          audio: "audio/1-1.mp3|28.5|31.5" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "等 我 嚟 介紹 一下，呢 位 係 吳 先生。",
          pinyin: "Deng² ngo⁵ lei⁴ gai³ xiu⁶ yed¹ ha⁵，ni¹ wei² hei⁶ Ng⁴ xin¹ sang¹.",
          mandarin: "我來介紹一下，這位是吳先生。",
          audio: "audio/1-1.mp3|32|36" // 例如: "audio/01/1-1-01.mp3"
        },
        {
          cantonese: "好 高興 認識 你。",
          pinyin: "Hou² gou¹ hing³ ying⁴ xig¹ nei⁵.",
          mandarin: "認識您很高興。",
          audio: "audio/1-1.mp3|37|38.5" // 例如: "audio/01/1-1-01.mp3"
        },
      ],

      // 二、重點詞彙 & 三、補充語彙
      vocabulary: {
        core: [
          {
            word: "(我)哋",
            pinyin: "(ngo⁵)déi⁶",
            meaning: "(我)們",
            audio: "audio/1-2.mp3|3|4.5" // 例如: "audio/01/v1.mp3"
          },
          {
            word: "呢（位）",
            pinyin: "ni¹/néi¹(wei²)",
            meaning: "這（位）",
            audio: "audio/1-2.mp3|5|7"
          },
          {
            word: "嗰（位）",
            pinyin: "go²(wei²)",
            meaning: "那（位）",
            audio: "audio/1-2.mp3|7.5|8.5"
          },
          {
            word: "係",
            pinyin: "hei⁶",
            meaning: "是",
            audio: "audio/1-2.mp3|9|10"
          },
          {
            word: "邊（個）",
            pinyin: "bin¹(go³)",
            meaning: "哪（個）；誰",
            audio: "audio/1-2.mp3|11|12.5"
          },
          {
            word: "乜嘢",
            pinyin: "med¹yé⁵",
            meaning: "什麼",
            audio: "audio/1-2.mp3|13|14.5"
          },
          {
            word: "佢",
            pinyin: "kêu⁵",
            meaning: "他；她；它",
            audio: "audio/1-2.mp3|14.5|16"
          },
          {
            word: "嘅",
            pinyin: "gé³",
            meaning: "的",
            audio: "audio/1-2.mp3|16.5|18"
          },
          {
            word: "嚟",
            pinyin: "lei⁴",
            meaning: "來",
            audio: "audio/1-2.mp3|18.5|19.5"
          },
          {
            word: "啦",
            pinyin: "la¹",
            meaning: "吧",
            audio: "audio/1-2.mp3|20|21.5"
          },
          {
            word: "好",
            pinyin: "hou²",
            meaning: "很",
            audio: "audio/1-2.mp3|21.5|23"
          }
        ],
        supplementary: [
          {
            category: "（一）常見姓氏",
            items: [
              { word: "陳", pinyin: "Cen⁴", meaning: "", audio: "audio/1-2.mp3|30|31" },
              { word: "李", pinyin: "Léi⁵", meaning: "", audio: "audio/1-2.mp3|31|32" },
              { word: "張", pinyin: "Zêng1", meaning: "", audio: "audio/1-2.mp3|32.5|33.5" },
              { word: "黃", pinyin: "Wong4", meaning: "", audio: "audio/1-2.mp3|34|35" },
              { word: "何", pinyin: "Ho⁴", meaning: "", audio: "audio/1-2.mp3|35.5|37" },
              { word: "歐", pinyin: "Eo¹", meaning: "", audio: "audio/1-2.mp3|37|38" },
              { word: "周", pinyin: "Zeo¹", meaning: "", audio: "audio/1-2.mp3|38.5|39.5" },
              { word: "胡", pinyin: "Wu⁴", meaning: "", audio: "audio/1-2.mp3|40|41" },
              { word: "馬", pinyin: "Ma⁵", meaning: "", audio: "audio/1-2.mp3|41.5|42.5" },
              { word: "麥", pinyin: "Meg⁶", meaning: "", audio: "audio/1-2.mp3|42.5|44" }
            ]
          },
          {
            category: "（二）常用稱謂／職稱",
            items: [
              { word: "小姐", pinyin: "xiu²zé²", meaning: "", audio: "audio/1-2.mp3|48|49.5" },
              { word: "太太", pinyin: "tai³tai²", meaning: "", audio: "audio/1-2.mp3|50|52" },
              { word: "女士", pinyin: "nêu⁵xi⁶", meaning: "", audio: "audio/1-2.mp3|52|53.5" },
              { word: "經理", pinyin: "ging¹léi²", meaning: "", audio: "audio/1-2.mp3|54|55.6" },
              { word: "秘書", pinyin: "béi³xu¹", meaning: "", audio: "audio/1-2.mp3|56|57.5" },
              { word: "會計", pinyin: "wui⁶gei³", meaning: "", audio: "audio/1-2.mp3|58|59.5" }
            ]
          }
        ]
      },

      // 五（一）語音講解
      phonetics: {
        topic: "（待填：本課語音主題，如聲母 / 韻母 / 聲調）",
        note: "（待填：發音要點說明）",
        items: [
          {
            label: "例字 / 對比",
            example: "（待填例詞）",
            pinyin: "（拼音）",
            audio: ""
          }
        ]
      },

      // 四、重點理解 & 五、語法講解（支持粵普對比句點擊發音）
      grammar: [
        {
          title: "語法講解：代詞——“呢”；“嗰”；“邊”",
          explanation: "1.充當指示代詞：",
          pairs: [
            {
              cantonese: "呢位小姐。",
              mandarin: "這位小姐。",
              audio: ""
            },
            {
              cantonese: "嗰三位先生。",
              mandarin: "這位先生。",
              audio: ""
            }
          ]
        }
      ],

      // 六、傳意項目介紹（中、下編使用；上編若無可留空 items: []）
      communicative: {
        topic: "",
        items: []
      },

      // 粵語趣談
      cultureNote: {
        title: "粵語趣談標題",
        content: "一般認為，粵語的發展經歷了五個時期。一、雛形期出現於秦漢，中原漢語開始進入嶺南地區。二、成長期出現於魏晉南北朝，中原人第一次大規模南遷，拉近了古粵語與中原漢語的差別。三、定型期出現於唐宋。隨着中原人第二次大規模南遷，粵語開始成為一種既能對應中古漢語發音（如《廣韻》）而又擁有獨立語言體系的語言。四、獨立發展期始於清初。中原漢語急劇地向北方官話的方向發展而處在南方的粵語則繼續平穩而緩慢地按照自己獨特的規律發展。滿清中末期，粵語首次逆向傳播到中原，這是由於當時的廣州成為唯一能接觸外來的人和物的地區。於此同時，粵人大量移民海外，致使粵語開始向外傳播。五、平行發展期出現於上世紀中葉，粵語開始演變為廣州粵語和香港粵語等方言片。"
      },

      // 互動練習（支持兩種題型：'choice' 選擇題 / 'reveal' 翻卡對答案題）
      exercises: [
        {
          type: "choice",
          question: "（待填：選擇題題幹，例如聽音辨字或選拼音）",
          audio: "", // 可選：若有聽力題可放音頻
          options: ["選項 A", "選項 B", "選項 C", "選項 D"],
          answer: "選項 A"
        },
        {
          type: "reveal",
          question: "（待填：對譯練習或句型改寫題幹）",
          answer: "（待填：點擊按鈕後顯示的參考答案）"
        }
      ],

      // 八、短文朗讀（可整段或分句放置音頻）
      reading: {
        title: "短文朗讀",
        fullAudio: "audio/1-5.mp3", // 例如: "audio/01/1-5.mp3"
        paragraphs: [
          {
            text: "高小姐介紹一位黃河先生同一位王貴初先生畀我認識。黃河先生就係黃河嗰個黃，王貴初先生嘅王係三畫王嗰個王。原來廣東話（粵語）嘅黃、王係同音，唔知就好容易（yung⁴yi⁶）搞錯（gao²co³）人哋嘅姓喇。",
            audio: ""
          }
        ]
      }
    },

    // ==================== 第 02 課（空白待填佔位） ====================
    {
      id: 2,
      part: "上編",
      title: "問候",
      pinyinTitle: "Men6 heo6",
      coverImage: "",
      leadSentence: { cantonese: "", pinyin: "", mandarin: "", audio: "" },
      dialogues: [],
      vocabulary: { core: [], supplementary: [] },
      phonetics: { topic: "", note: "", items: [] },
      grammar: [],
      communicative: { topic: "", items: [] },
      cultureNote: { title: "", content: "" },
      exercises: [],
      reading: { title: "短文朗讀", fullAudio: "", paragraphs: [] }
    },

    // ==================== 中編示範（第 11 課） ====================
    {
      id: 11,
      part: "中編",
      title: "開戶口",
      pinyinTitle: "Hoi1 wu6 heo2",
      coverImage: "",
      leadSentence: { cantonese: "", pinyin: "", mandarin: "", audio: "" },
      dialogues: [],
      vocabulary: { core: [], supplementary: [] },
      phonetics: { topic: "", note: "", items: [] },
      grammar: [],
      communicative: {
        topic: "請求",
        items: [
          {
            phrase: "（待填：傳意用語）",
            example: "（待填：例句）",
            pinyin: "（拼音）",
            audio: ""
          }
        ]
      },
      cultureNote: { title: "", content: "" },
      exercises: [],
      reading: { title: "短文朗讀", fullAudio: "", paragraphs: [] }
    },

    // ==================== 下編示範（第 21 課） ====================
    {
      id: 21,
      part: "下編",
      title: "報紙",
      pinyinTitle: "Bou3 ji2",
      coverImage: "",
      leadSentence: { cantonese: "", pinyin: "", mandarin: "", audio: "" },
      dialogues: [],
      vocabulary: { core: [], supplementary: [] },
      phonetics: { topic: "", note: "", items: [] },
      grammar: [],
      communicative: { topic: "可能", items: [] },
      cultureNote: { title: "", content: "" },
      exercises: [],
      reading: { title: "短文朗讀", fullAudio: "", paragraphs: [] }
    }
  ]
};