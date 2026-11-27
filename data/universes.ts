export const universes = [
  { id: 'naruto', name: 'Naruto', subtitle: 'Путь ниндзя', color: '#ff9c32', symbol: '忍', cards: ['naruto','sasuke','kakashi','sakura','madara','itachi'] },
  { id: 'onepiece', name: 'One Piece', subtitle: 'Эра пиратов', color: '#3eb9ed', symbol: '海', cards: ['luffy','zoro','sanji','kaido','bigmom','shanks'] },
  { id: 'bleach', name: 'Bleach', subtitle: 'Мир синигами', color: '#a19cfc', symbol: '魂', cards: ['ichigo','aizen','kenpachi','rukia','byakuya','yhwach'] },
  { id: 'jjk', name: 'Jujutsu Kaisen', subtitle: 'Проклятая энергия', color: '#d086ec', symbol: '呪', cards: ['gojo','sukuna','yuji','yuta','maki','toji'] },
  { id: 'dragonball', name: 'Dragon Ball Z', subtitle: 'За пределами силы', color: '#a6cf61', symbol: '龍', cards: ['goku','vegeta','frieza','cell','buu','piccolo'] },
  { id: 'hxh', name: 'Hunter × Hunter', subtitle: 'Воля охотника', color: '#58ca98', symbol: '狩', cards: ['gon','killua','kurapika','hisoka','chrollo','meruem'] },
  { id: 'opm', name: 'One Punch Man', subtitle: 'Всего один удар', color: '#f7d355', symbol: '拳', cards: ['saitama','genos','garou','tatsumaki','boros','bang'] },
  { id: 'demonslayer', name: 'Demon Slayer', subtitle: 'Клинок и дыхание', color: '#59c6bc', symbol: '鬼', cards: ['tanjiro','nezuko','zenitsu','inosuke','giyu','muzan'] },
  { id: 'mha', name: 'My Hero Academia', subtitle: 'Плюс ультра', color: '#75cb8a', symbol: '英', cards: ['deku','bakugo','todoroki','allmight','shigaraki','allforone'] },
  { id: 'blackclover', name: 'Black Clover', subtitle: 'Магия без границ', color: '#bfb7e9', symbol: '魔', cards: ['asta','yuno','yami','noelle','mereoleona','julius'] },
  { id: 'fairytail', name: 'Fairy Tail', subtitle: 'Сила гильдии', color: '#fa8d7c', symbol: '炎', cards: ['natsu','lucy','erza','gray','gildarts','acnologia'] },
  { id: 'fma', name: 'Fullmetal Alchemist', subtitle: 'Равноценный обмен', color: '#d4ab68', symbol: '錬', cards: ['edward','alphonse','mustang','scar','kingbradley','father'] },
] as const;
export type UniverseId = typeof universes[number]['id'];
export const allCards = universes.flatMap(u => [...u.cards]);
