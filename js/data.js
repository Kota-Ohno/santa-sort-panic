// Game data: kids, hilarious items, bombs, ranks, badges, date flavor

export const GAME_DURATION = 60; // seconds
export const FEVER_THRESHOLD = 10; // combo count to trigger fever
export const FEVER_DURATION = 7.0; // seconds
export const MAX_QUEUE = 6; // overflow limit
export const GAME_URL = "https://kota-ohno.github.io/santa-sort-panic/";

export function getShiftDateFlavor() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (m === 12 && d === 24) {
    return {
      badge: "🎄 イブ本番・納期ギリギリ工場",
      resultDate: "⏰ 12/25 00:00 メリークリスマス！",
      hudLabel: "12/24 イブ",
    };
  }
  if (m === 12 && d === 25) {
    return {
      badge: "🎄 クリスマス当日・駆け込み最終便工場",
      resultDate: "⏰ クリスマス最終便 配達完了！",
      hudLabel: "12/25 当日",
    };
  }
  if (m === 12 && d >= 26) {
    return {
      badge: "🎄 12/26以降・もう手遅れ工場",
      resultDate: "⏰ 遅刻確定！でも一応退勤",
      hudLabel: "納期超過",
    };
  }
  return {
    badge: "🎄 12/24-25 クリスマス限定・先行稼働中",
    resultDate: "⏰ 12/24 00:00 イブ突入！",
    hudLabel: "12/24-25",
  };
}

export const KIDS = {
  left: {
    id: "left",
    name: "実利キッズ",
    shortName: "実利",
    demand: "ガチ実用品",
    icon: "💎",
    color: "#0ea5e9",
    colorDark: "#0369a1",
    colorLight: "#7dd3fc",
    bg: "rgba(14, 165, 233, 0.24)",
    keyHint: "← / A",
    hairColor: "#1e3a8a",
    shirtColor: "#0284c7",
    idleLines: ["リターン重視で", "現物支給くれ", "資産になる物!"],
  },
  center: {
    id: "center",
    name: "脳筋キッズ",
    shortName: "脳筋",
    demand: "デカアツ飯",
    icon: "🍖",
    color: "#f97316",
    colorDark: "#c2410c",
    colorLight: "#fdba74",
    bg: "rgba(249, 115, 22, 0.24)",
    keyHint: "↓ / S",
    hairColor: "#7c2d12",
    shirtColor: "#ea580c",
    idleLines: ["カロリーくれ!", "筋肥大するやつ", "デカければ正義"],
  },
  right: {
    id: "right",
    name: "カオスキッズ",
    shortName: "カオス",
    demand: "ヤバ光る物",
    icon: "🌀",
    color: "#a855f7",
    colorDark: "#7e22ce",
    colorLight: "#d8b4fe",
    bg: "rgba(168, 85, 247, 0.24)",
    keyHint: "→ / D",
    hairColor: "#4c1d95",
    shirtColor: "#9333ea",
    idleLines: ["闇に光る物を", "映える謎物体!", "常識を壊せ!"],
  },
};

export const KID_ORDER = ["left", "center", "right"];

export const ITEMS = [
  // left: 実利キッズ (12 items)
  {
    id: "rtx_box",
    category: "left",
    name: "RTX9090(箱)",
    icon: "🖥️",
    santaQuip: "中身は夢だ!",
    kidGood: "箱だけで優勝!",
    kidBad: "何の部品だよ",
  },
  {
    id: "crypto_usb",
    category: "left",
    name: "謎の暗号USB",
    icon: "🔑",
    santaQuip: "パスは忘れた!",
    kidGood: "億り人への鍵!",
    kidBad: "怪しすぎるだろ",
  },
  {
    id: "gold_choco",
    category: "left",
    name: "純金チョコ棒",
    icon: "🪙",
    santaQuip: "歯が折れるぞ!",
    kidGood: "換金率100%!",
    kidBad: "噛めるかこれ!",
  },
  {
    id: "tax_return",
    category: "left",
    name: "確定申告書",
    icon: "📑",
    santaQuip: "控除を狙え!",
    kidGood: "節税ガチ勢歓喜",
    kidBad: "夢が死んだわ",
  },
  {
    id: "nikkei",
    category: "left",
    name: "日経平均",
    icon: "📈",
    santaQuip: "右肩上がりで!",
    kidGood: "利確の朝だ!",
    kidBad: "食えねぇよ!",
  },
  {
    id: "beans_raw",
    category: "left",
    name: "高級豆(生)",
    icon: "☕",
    santaQuip: "自分で焙煎な!",
    kidGood: "意識高まるぅ!",
    kidBad: "硬すぎて無理",
  },
  {
    id: "phone_mock",
    category: "left",
    name: "最新スマホ模型",
    icon: "📱",
    santaQuip: "軽さ世界一!",
    kidGood: "見栄を張れる!",
    kidBad: "光らない板!",
  },
  {
    id: "pension_10",
    category: "left",
    name: "老後資金10円",
    icon: "💰",
    santaQuip: "複利で増やせ!",
    kidGood: "歴史的一歩だ!",
    kidBad: "少なすぎて泣く",
  },
  {
    id: "startup_book",
    category: "left",
    name: "起業の本",
    icon: "📘",
    santaQuip: "まずは朝活だ!",
    kidGood: "明日会社立てる",
    kidBad: "文字が多すぎる",
  },
  {
    id: "furusato",
    category: "left",
    name: "ふるさと納税",
    icon: "📦",
    santaQuip: "年末ギリギリ!",
    kidGood: "実質2000円!",
    kidBad: "何が届くんだ",
  },
  {
    id: "gold_bar",
    category: "left",
    name: "のべ棒(小)",
    icon: "🧈",
    santaQuip: "バターじゃない!",
    kidGood: "資産防衛バッチリ",
    kidBad: "溶けねぇし!",
  },
  {
    id: "point_card",
    category: "left",
    name: "5倍クーポン",
    icon: "🎟️",
    santaQuip: "期限は今日だ!",
    kidGood: "ポイ活の神!",
    kidBad: "紙くずじゃん",
  },

  // center: 脳筋キッズ (12 items — note: NO 🔥 emoji to avoid bomb collision!)
  {
    id: "raw_turkey",
    category: "center",
    name: "生ターキー",
    icon: "🦃",
    santaQuip: "気合いで焼け!",
    kidGood: "タンパク質塊!",
    kidBad: "まだ生きてない?",
  },
  {
    id: "jiro_ramen",
    category: "center",
    name: "マシマシ二郎",
    icon: "🍜",
    santaQuip: "ニンニク全増し!",
    kidGood: "汁ごと一気飲み!",
    kidBad: "胃もたれ確定!",
  },
  {
    id: "dumbbell_30",
    category: "center",
    name: "30kgダンベル",
    icon: "🏋️",
    santaQuip: "靴下が破れた!",
    kidGood: "二頭筋が歓喜!",
    kidBad: "床が抜けるわ!",
  },
  {
    id: "rush_cake",
    category: "center",
    name: "当日予約ケーキ",
    icon: "🎂",
    santaQuip: "ギリギリ確保!",
    kidGood: "糖質ウメェェ!",
    kidBad: "崩れてるぞ!",
  },
  {
    id: "wagyu_frozen",
    category: "center",
    name: "冷凍A5和牛",
    icon: "🥩",
    santaQuip: "凶器になるぞ!",
    kidGood: "霜降り最強!!",
    kidBad: "冷たすぎるわ!",
  },
  {
    id: "hot_sauce",
    category: "center",
    name: "激辛デスソース",
    icon: "🌶️",
    santaQuip: "火を吹くぞ!",
    kidGood: "燃えるパンプ!",
    kidBad: "舌が消滅する!",
  },
  {
    id: "campfire",
    category: "center",
    name: "焚き火セット",
    icon: "🏕️",
    santaQuip: "室内はNGな!",
    kidGood: "ワイルドで最高!",
    kidBad: "家が燃えるわ!",
  },
  {
    id: "protein_barrel",
    category: "center",
    name: "プロテイン樽",
    icon: "🛢️",
    santaQuip: "1年分だ飲め!",
    kidGood: "肩がメロンに!",
    kidBad: "重すぎるんだよ",
  },
  {
    id: "mega_karaage",
    category: "center",
    name: "特大からあげ",
    icon: "🍗",
    santaQuip: "レモン勝手にな!",
    kidGood: "正義の揚げ物!",
    kidBad: "油がすごいわ!",
  },
  {
    id: "pro_mayo",
    category: "center",
    name: "業務用マヨ",
    icon: "🧴",
    santaQuip: "直飲み推奨だ!",
    kidGood: "全部マヨ味だ!",
    kidBad: "シャンプーか?",
  },
  {
    id: "ramen_pot",
    category: "center",
    name: "鍋ごとカレー",
    icon: "🍛",
    santaQuip: "2日目のやつ!",
    kidGood: "無限おかわり!",
    kidBad: "こぼれてるぞ!",
  },
  {
    id: "rice_10kg",
    category: "center",
    name: "年越し白米10kg",
    icon: "🍚",
    santaQuip: "担いで帰れ!",
    kidGood: "増量期バンザイ!",
    kidBad: "重いだけじゃん",
  },

  // right: カオスキッズ (12 items)
  {
    id: "donki_sword",
    category: "right",
    name: "ドンキの聖剣",
    icon: "🗡️",
    santaQuip: "電池別売りだ!",
    kidGood: "右手が疼くぅ!",
    kidBad: "プラスチック!",
  },
  {
    id: "cursed_doll",
    category: "right",
    name: "呪いの人形",
    icon: "🪆",
    santaQuip: "返品不可だぞ!",
    kidGood: "毎日会話できる!",
    kidBad: "目が合った怖い",
  },
  {
    id: "mirror_ball",
    category: "right",
    name: "爆音ミラー球",
    icon: "🪩",
    santaQuip: "天井ぶち抜け!",
    kidGood: "部屋がクラブ化!",
    kidBad: "眩しすぎるわ!",
  },
  {
    id: "moai",
    category: "right",
    name: "謎のモアイ",
    icon: "🗿",
    santaQuip: "イースター直送!",
    kidGood: "圧倒的映え!!",
    kidBad: "置く場所ない!",
  },
  {
    id: "alien_egg",
    category: "right",
    name: "宇宙人の卵",
    icon: "🥚",
    santaQuip: "温めると光る!",
    kidGood: "孵化待機なう!",
    kidBad: "ヌルヌルする!",
  },
  {
    id: "dino_suit",
    category: "right",
    name: "恐竜着ぐるみ",
    icon: "🦖",
    santaQuip: "登校はこれで!",
    kidGood: "街の覇者になる!",
    kidBad: "視界がゼロだ!",
  },
  {
    id: "dark_grimoire",
    category: "right",
    name: "闇の魔導書",
    icon: "🔮",
    santaQuip: "中2の頃に書いた",
    kidGood: "禁断の知識だ!",
    kidBad: "読めねぇ文字!",
  },
  {
    id: "gaming_buddha",
    category: "right",
    name: "光るゲーミング仏",
    icon: "🧘",
    santaQuip: "1670万色で光る!",
    kidGood: "悟りが爆速で!",
    kidBad: "バチ当たりだ!",
  },
  {
    id: "legend_branch",
    category: "right",
    name: "伝説の木の枝",
    icon: "🪄",
    santaQuip: "公園で拾った!",
    kidGood: "魔力満タンだ!",
    kidBad: "ただの棒じゃん",
  },
  {
    id: "viral_rock",
    category: "right",
    name: "バズる石ころ",
    icon: "🪨",
    santaQuip: "顔が付いてる!",
    kidGood: "万バズ確定だ!",
    kidBad: "庭に落ちてた!",
  },
  {
    id: "ufo_lamp",
    category: "right",
    name: "召喚用UFO",
    icon: "🛸",
    santaQuip: "受信感度バリ3!",
    kidGood: "迎えに来たぞ!",
    kidBad: "変な音する!",
  },
  {
    id: "rgb_wig",
    category: "right",
    name: "七色アフロ",
    icon: "🌈",
    santaQuip: "寝癖を隠せ!",
    kidGood: "銀河系デビュー!",
    kidBad: "目立つだけだろ",
  },
];

// Bombs (must be burned in normal play; cheered wildly in FEVER!)
export const BOMBS = [
  {
    id: "yearend_tax",
    category: "bomb",
    name: "年末調整の不備",
    icon: "📋",
    santaQuip: "見なかった事に!",
    kidBad: "年が越せない!",
    feverGood: "還付金来い!!",
    yeetQuip: "闇に葬った!!",
  },
  {
    id: "bonenkai_host",
    category: "bomb",
    name: "忘年会の幹事",
    icon: "🍺",
    santaQuip: "一番重いやつ!",
    kidBad: "店まだ取ってない!",
    feverGood: "全員で乾杯!!",
    yeetQuip: "即バックレ!!",
  },
  {
    id: "redelivery",
    category: "bomb",
    name: "当日再配達",
    icon: "📮",
    santaQuip: "今すぐ燃やせ!",
    kidBad: "24日に届かん!",
    feverGood: "置き配で解決!!",
    yeetQuip: "不在票シュート!",
  },
  {
    id: "tax_bill",
    category: "bomb",
    name: "住民税通知",
    icon: "💸",
    santaQuip: "そっと燃やせ!",
    kidBad: "夢が吹き飛んだ!",
    feverGood: "納税で優勝!!",
    yeetQuip: "証拠隠滅完了!",
  },
  {
    id: "boss_overtime",
    category: "bomb",
    name: "残業依頼メール",
    icon: "📧",
    santaQuip: "即ゴミ箱行きだ!",
    kidBad: "冬休みが消えた!",
    feverGood: "むしろ燃える!!",
    yeetQuip: "既読スルー成功!",
  },
  {
    id: "time_bomb",
    category: "bomb",
    name: "謎の時限爆弾",
    icon: "💣",
    santaQuip: "誰が入れたこれ!",
    kidBad: "家が飛んだわ!",
    feverGood: "花火みたい!!",
    yeetQuip: "空高くドーン!!",
  },
  {
    id: "red_test",
    category: "bomb",
    name: "赤点テスト",
    icon: "📝",
    santaQuip: "親に見せるな!",
    kidBad: "サンタにまで!!",
    feverGood: "逆にアート!!",
    yeetQuip: "成績を改ざん!",
  },
  {
    id: "forgot_sub",
    category: "bomb",
    name: "解約忘れサブスク",
    icon: "💳",
    santaQuip: "毎月消えるやつ!",
    kidBad: "財布が痛い!!",
    feverGood: "経済回してる!!",
    yeetQuip: "強引に解約!!",
  },
];

export const FEVER_QUIPS = [
  "全部ヨシ!!",
  "勢いで解決!!",
  "無理やり優勝!",
  "納期が溶けた!",
  "なんかバズった!",
  "奇跡のゴリ押し!",
];

export const RANKS = [
  { min: 65000, grade: "SSS", cls: "rank-sss",   color: "#facc15", title: "労基署も諦めた聖夜の特異点" },
  { min: 45000, grade: "SS",  cls: "rank-ss",    color: "#ef4444", title: "ソリより速い超音速ブラックCEO" },
  { min: 30000, grade: "S+",  cls: "rank-splus", color: "#ec4899", title: "伝説のコンプラ違反サンタ" },
  { min: 18000, grade: "S",   cls: "rank-s",     color: "#f59e0b", title: "闇工場の絶対エース" },
  { min: 11000, grade: "A",   cls: "rank-a",     color: "#0ea5e9", title: "ゴリ押し配送のプロ" },
  { min: 5500,  grade: "B",   cls: "rank-b",     color: "#22c55e", title: "そこそこ有能バイトサンタ" },
  { min: 0,     grade: "C",   cls: "rank-c",     color: "#64748b", title: "誤配しまくり見習いサンタ" },
];

export function getRankInfo(score) {
  for (let i = 0; i < RANKS.length; i++) {
    if (score >= RANKS[i].min) {
      const next = i > 0 ? RANKS[i - 1] : null;
      return {
        ...RANKS[i],
        nextGrade: next ? next.grade : null,
        pointsToNext: next ? next.min - score : 0,
      };
    }
  }
  return { ...RANKS[RANKS.length - 1], nextGrade: "B", pointsToNext: 5500 };
}

export function getSpecialBadges(stats) {
  const badges = [];
  if (stats.correct >= 100) badges.push("🚀 100件突破の鬼");
  if (stats.bombYeet >= 5) badges.push("🔥 隠蔽の達人");
  if (stats.bombHits >= 2) badges.push("💸 請求書配布犯");
  if (stats.mistakes === 0 && stats.correct >= 15) badges.push("✨ ノーミス聖人");
  if (stats.feverCount >= 2) badges.push("🪩 フィーバー中毒");
  if (stats.maxCombo >= 20) badges.push("⚡ 超光速コンボ");
  if (stats.goldCaught >= 3) badges.push("👑 駆け込み大富豪");
  return badges.slice(0, 3);
}
