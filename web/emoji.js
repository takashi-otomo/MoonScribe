/**
 * web/emoji.js — 絵文字ショートコード辞書 (Issue #58)
 *
 * NOTE: このファイルは preview.js と src/main/main.mbt (web_html() inline JS) の
 *       双方で使用する。inline JS にはコンパクトなサブセットを直接埋め込むこと。
 */

export const EMOJI_MAP = {
  // 顔・感情
  smile: '😄', grinning: '😀', laughing: '😆', blush: '😊', heart_eyes: '😍',
  joy: '😂', sob: '😭', sweat: '😅', thinking: '🤔', wink: '😉',
  sunglasses: '😎', confused: '😕', cry: '😢', angry: '😠', disappointed: '😞',
  worried: '😟', fearful: '😨', flushed: '😳', scream: '😱', ghost: '👻',
  alien: '👽', robot: '🤖',

  // 手・ジェスチャー
  wave: '👋', thumbsup: '👍', thumbsdown: '👎', clap: '👏', pray: '🙏',
  muscle: '💪', point_right: '👉', point_left: '👈', point_up: '☝️',
  point_down: '👇', ok_hand: '👌', raised_hands: '🙌', handshake: '🤝',

  // 記号・マーク
  heart: '❤️', tada: '🎉', sparkles: '✨', boom: '💥', fire: '🔥',
  star: '⭐', zap: '⚡', rainbow: '🌈', sun: '☀️', cloud: '☁️',
  snowflake: '❄️', check: '✅', white_check_mark: '✅', heavy_check_mark: '✔️',
  x: '❌', warning: '⚠️', no_entry: '⛔', stop_sign: '🛑',
  exclamation: '❗', question: '❓', sos: '🆘', new: '🆕', free: '🆓',
  cool: '🆒', vs: '🆚', bulb: '💡', gem: '💎', eyes: '👀',
  sweat_drops: '💦', zzz: '💤', speech_balloon: '💬', thought_balloon: '💭',

  // 動物
  cat: '🐱', dog: '🐶', bear: '🐻', panda_face: '🐼', fox_face: '🦊',
  wolf: '🐺', pig: '🐷', frog: '🐸', penguin: '🐧', bird: '🐦',
  hatching_chick: '🐣', turtle: '🐢', snake: '🐍', dragon: '🐲',
  fish: '🐟', whale: '🐳',

  // 食べ物・飲み物
  apple: '🍎', banana: '🍌', grapes: '🍇', watermelon: '🍉',
  pizza: '🍕', hamburger: '🍔', sushi: '🍣', ramen: '🍜',
  coffee: '☕', beer: '🍺', wine_glass: '🍷', tropical_drink: '🍹',

  // 場所・乗り物
  house: '🏠', office: '🏢', mountain: '⛰️', car: '🚗', bus: '🚌',
  airplane: '✈️', train: '🚂', ship: '🚢', rocket: '🚀',

  // テクノロジー
  computer: '💻', keyboard: '⌨️', iphone: '📱', camera: '📷', tv: '📺',
  battery: '🔋', electric_plug: '🔌',

  // ツール・文具
  hammer: '🔨', wrench: '🔧', key: '🔑', lock: '🔒', unlock: '🔓',
  mag: '🔍', scissors: '✂️', pen: '✒️', pencil2: '✏️',
  straight_ruler: '📏', triangular_ruler: '📐', pushpin: '📌',
  round_pushpin: '📍', paperclip: '📎', link: '🔗',

  // ビジネス・ドキュメント
  money_with_wings: '💸', moneybag: '💰', credit_card: '💳',
  chart: '📊', calendar: '📅', clipboard: '📋', memo: '📝',
  book: '📖', books: '📚', newspaper: '📰', loudspeaker: '📢',
  mega: '📣', bell: '🔔', mailbox: '📫', inbox_tray: '📥',
  outbox_tray: '📤', package: '📦', label: '🏷️',

  // 達成・ゲーム
  trophy: '🏆', medal_sports: '🏅', dart: '🎯', video_game: '🎮',
  musical_note: '🎵', art: '🎨', checkered_flag: '🏁',

  // 自然・天気
  earth_asia: '🌏', globe_with_meridians: '🌐',

  // その他
  construction: '🚧', recycle: '♻️',
  jp: '🇯🇵',
};
