// さけのわAPIの型定義
export interface SakeArea {
  id: number;
  name: string;
}

export interface SakeBrand {
  id: number;
  name: string;
  breweryId?: number;
}

export interface SakeBrewery {
  id: number;
  name: string;
  areaId: number;
}

export interface FlavorChart {
  brandId: number;
  f1: number; // 華やか
  f2: number; // 芳醇
  f3: number; // 重厚
  f4: number; // 穏やか
  f5: number; // ドライ
  f6: number; // 軽快
}

export interface FlavorTag {
  id: number;
  tag: string;
}

export interface BrandFlavorTag {
  brandId: number;
  tagIds: number[];
}

export interface RankingItem {
  rank: number;
  score: number;
  brandId: number;
}

export interface AreaRanking {
  areaId: number;
  ranking: RankingItem[];
}

export interface RankingResponse {
  yearMonth: string;
  overall: RankingItem[];
  areas: AreaRanking[];
}

// ゲーム用の日本酒カード型定義
export interface SakeCard {
  id: number;
  name: string;
  brewery?: string;
  area?: string;
  flavorChart: FlavorChart;
  tags: string[];
  rank?: number;
  score?: number;
  // バトル用ステータス
  attack: number;    // 華やか
  defense: number;   // 芳醇
  hp: number;        // 重厚
  healing: number;   // 穏やか
  speed: number;     // ドライ
  evasion: number;   // 軽快
}

// バトル関連の型定義
export interface BattleState {
  playerCard: SakeCard;
  opponentCard: SakeCard;
  playerHp: number;
  opponentHp: number;
  turn: 'player' | 'opponent';
  battleLog: string[];
  isGameOver: boolean;
  winner?: 'player' | 'opponent';
}
