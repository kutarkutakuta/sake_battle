import { 
  SakeArea, 
  SakeBrand, 
  SakeBrewery, 
  FlavorChart, 
  FlavorTag, 
  BrandFlavorTag, 
  RankingResponse,
  SakeCard
} from '@/types/sake';

const API_BASE_URL = '/api';

export class SakenowaAPI {
  // 地域一覧を取得
  static async getAreas(): Promise<SakeArea[]> {
    const response = await fetch(`${API_BASE_URL}/areas`);
    if (!response.ok) throw new Error('地域データの取得に失敗しました');
    const data = await response.json();
    return data.areas;
  }

  // 銘柄一覧を取得
  static async getBrands(): Promise<SakeBrand[]> {
    const response = await fetch(`${API_BASE_URL}/brands`);
    if (!response.ok) throw new Error('銘柄データの取得に失敗しました');
    const data = await response.json();
    return data.brands;
  }

  // 蔵元一覧を取得
  static async getBreweries(): Promise<SakeBrewery[]> {
    const response = await fetch(`${API_BASE_URL}/breweries`);
    if (!response.ok) throw new Error('蔵元データの取得に失敗しました');
    const data = await response.json();
    return data.breweries;
  }

  // フレーバーチャートを取得
  static async getFlavorCharts(): Promise<FlavorChart[]> {
    const response = await fetch(`${API_BASE_URL}/flavor-charts`);
    if (!response.ok) throw new Error('フレーバーチャートの取得に失敗しました');
    const data = await response.json();
    return data.flavorCharts;
  }

  // フレーバータグ一覧を取得
  static async getFlavorTags(): Promise<FlavorTag[]> {
    const response = await fetch(`${API_BASE_URL}/flavor-tags`);
    if (!response.ok) throw new Error('フレーバータグの取得に失敗しました');
    const data = await response.json();
    return data.tags;
  }

  // 銘柄ごとのフレーバータグを取得
  static async getBrandFlavorTags(): Promise<BrandFlavorTag[]> {
    const response = await fetch(`${API_BASE_URL}/brand-flavor-tags`);
    if (!response.ok) throw new Error('銘柄フレーバータグの取得に失敗しました');
    const data = await response.json();
    return data.flavorTags;
  }

  // ランキングを取得
  static async getRankings(): Promise<RankingResponse> {
    const response = await fetch(`${API_BASE_URL}/rankings`);
    if (!response.ok) throw new Error('ランキングの取得に失敗しました');
    return response.json();
  }

  // ゲーム用にSakeCardを生成（sake-searchエンドポイントを使用）
  static async getSakeCards(limit: number = 50, randomOrder: boolean = false): Promise<SakeCard[]> {
    try {
      console.log(`[DEBUG] getSakeCards: Fetching ${limit} cards, random: ${randomOrder}...`);
      const randomParam = randomOrder ? '&random=true' : '';
      const response = await fetch(`${API_BASE_URL}/sake-search?limit=${limit}${randomParam}`);
      
      console.log(`[DEBUG] getSakeCards: Response status: ${response.status}`);
      
      if (!response.ok) {
        let errorDetails = 'Unknown error';
        try {
          const errorData = await response.json();
          errorDetails = errorData.details || errorData.error || errorData.message || 'サーバーエラーが発生しました';
          console.error('[DEBUG] getSakeCards error details:', errorData);
        } catch (parseError) {
          console.error('[DEBUG] Failed to parse error response:', parseError);
          errorDetails = `HTTP ${response.status} - ${response.statusText}`;
        }
        throw new Error(errorDetails);
      }
      
      const data = await response.json();
      console.log(`[DEBUG] getSakeCards: Successfully retrieved ${data.cards?.length || 0} cards`);
      return data.cards || [];
    } catch (error) {
      console.error('日本酒カードデータの取得に失敗しました:', error);
      
      // フォールバック: モックデータを返す
      console.log('[DEBUG] getSakeCards: Falling back to mock data');
      return this.getMockSakeCards(limit);
    }
  }

  // モックデータ（API取得に失敗した場合の代替）
  private static getMockSakeCards(limit: number): SakeCard[] {
    const mockCards: SakeCard[] = [
      {
        id: 1,
        name: "獺祭 純米大吟醸",
        brewery: "旭酒造",
        area: "山口県",
        flavorChart: { brandId: 1, f1: 0.8, f2: 0.7, f3: 0.6, f4: 0.5, f5: 0.4, f6: 0.9 },
        tags: ["フルーティー", "華やか", "甘口"],
        rank: 1,
        score: 4.5,
        attack: 80,
        defense: 70,
        hp: 110,
        healing: 50,
        speed: 40,
        evasion: 90
      },
      {
        id: 2,
        name: "久保田 萬寿",
        brewery: "朝日酒造",
        area: "新潟県",
        flavorChart: { brandId: 2, f1: 0.6, f2: 0.8, f3: 0.7, f4: 0.9, f5: 0.8, f6: 0.5 },
        tags: ["芳醇", "まろやか", "辛口"],
        rank: 2,
        score: 4.3,
        attack: 60,
        defense: 80,
        hp: 120,
        healing: 90,
        speed: 80,
        evasion: 50
      },
      {
        id: 3,
        name: "八海山 純米吟醸",
        brewery: "八海醸造",
        area: "新潟県",
        flavorChart: { brandId: 3, f1: 0.5, f2: 0.6, f3: 0.5, f4: 0.8, f5: 0.9, f6: 0.7 },
        tags: ["すっきり", "軽快", "辛口"],
        rank: 3,
        score: 4.1,
        attack: 50,
        defense: 60,
        hp: 100,
        healing: 80,
        speed: 90,
        evasion: 70
      },
      {
        id: 4,
        name: "十四代 本丸",
        brewery: "高木酒造",
        area: "山形県",
        flavorChart: { brandId: 4, f1: 0.9, f2: 0.8, f3: 0.7, f4: 0.6, f5: 0.5, f6: 0.8 },
        tags: ["甘口", "濃醇", "華やか"],
        rank: 4,
        score: 4.7,
        attack: 90,
        defense: 60,
        hp: 105,
        healing: 60,
        speed: 50,
        evasion: 80
      },
      {
        id: 5,
        name: "黒龍 石田屋",
        brewery: "黒龍酒造",
        area: "福井県",
        flavorChart: { brandId: 5, f1: 0.7, f2: 0.9, f3: 0.8, f4: 0.7, f5: 0.6, f6: 0.6 },
        tags: ["芳醇", "深み", "辛口"],
        rank: 5,
        score: 4.4,
        attack: 70,
        defense: 90,
        hp: 115,
        healing: 70,
        speed: 60,
        evasion: 60
      },
      {
        id: 6,
        name: "写楽 純米吟醸",
        brewery: "宮泉銘醸",
        area: "福島県",
        flavorChart: { brandId: 6, f1: 0.8, f2: 0.6, f3: 0.5, f4: 0.7, f5: 0.8, f6: 0.7 },
        tags: ["フルーティー", "爽やか", "中口"],
        rank: 6,
        score: 4.2,
        attack: 75,
        defense: 55,
        hp: 95,
        healing: 85,
        speed: 75,
        evasion: 75
      },
      {
        id: 7,
        name: "飛露喜 純米吟醸",
        brewery: "廣木酒造本店",
        area: "福島県",
        flavorChart: { brandId: 7, f1: 0.9, f2: 0.7, f3: 0.6, f4: 0.5, f5: 0.7, f6: 0.8 },
        tags: ["甘口", "フルーティー", "華やか"],
        rank: 7,
        score: 4.6,
        attack: 85,
        defense: 65,
        hp: 100,
        healing: 55,
        speed: 70,
        evasion: 85
      },
      {
        id: 8,
        name: "而今 純米吟醸",
        brewery: "木屋正酒造",
        area: "三重県",
        flavorChart: { brandId: 8, f1: 0.8, f2: 0.8, f3: 0.7, f4: 0.6, f5: 0.6, f6: 0.7 },
        tags: ["バランス", "芳醇", "中口"],
        rank: 8,
        score: 4.5,
        attack: 78,
        defense: 75,
        hp: 108,
        healing: 65,
        speed: 65,
        evasion: 72
      },
      {
        id: 9,
        name: "田酒 純米吟醸",
        brewery: "西田酒造店",
        area: "青森県",
        flavorChart: { brandId: 9, f1: 0.6, f2: 0.7, f3: 0.8, f4: 0.8, f5: 0.7, f6: 0.5 },
        tags: ["辛口", "すっきり", "軽快"],
        rank: 9,
        score: 4.0,
        attack: 55,
        defense: 70,
        hp: 90,
        healing: 80,
        speed: 85,
        evasion: 65
      },
      {
        id: 10,
        name: "剣菱 黒松剣菱",
        brewery: "剣菱酒造",
        area: "兵庫県",
        flavorChart: { brandId: 10, f1: 0.4, f2: 0.5, f3: 0.9, f4: 0.9, f5: 0.8, f6: 0.3 },
        tags: ["辛口", "重厚", "伝統"],
        rank: 10,
        score: 3.8,
        attack: 45,
        defense: 95,
        hp: 130,
        healing: 40,
        speed: 30,
        evasion: 40
      },
      {
        id: 11,
        name: "鳳凰美田 純米吟醸",
        brewery: "小林酒造",
        area: "栃木県",
        flavorChart: { brandId: 11, f1: 0.9, f2: 0.6, f3: 0.4, f4: 0.6, f5: 0.7, f6: 0.9 },
        tags: ["甘口", "華やか", "果実味"],
        rank: 11,
        score: 4.3,
        attack: 88,
        defense: 58,
        hp: 98,
        healing: 62,
        speed: 68,
        evasion: 88
      },
      {
        id: 12,
        name: "雨後の月 純米吟醸",
        brewery: "相原酒造",
        area: "広島県",
        flavorChart: { brandId: 12, f1: 0.7, f2: 0.8, f3: 0.6, f4: 0.7, f5: 0.8, f6: 0.6 },
        tags: ["バランス", "芳醇", "まろやか"],
        rank: 12,
        score: 4.1,
        attack: 68,
        defense: 78,
        hp: 112,
        healing: 75,
        speed: 58,
        evasion: 63
      },
      {
        id: 13,
        name: "出羽桜 桜花吟醸",
        brewery: "出羽桜酒造",
        area: "山形県",
        flavorChart: { brandId: 13, f1: 0.8, f2: 0.5, f3: 0.5, f4: 0.7, f5: 0.8, f6: 0.8 },
        tags: ["フルーティー", "爽やか", "軽快"],
        rank: 13,
        score: 3.9,
        attack: 72,
        defense: 52,
        hp: 88,
        healing: 82,
        speed: 88,
        evasion: 78
      },
      {
        id: 14,
        name: "梵 純米大吟醸",
        brewery: "加藤吉平商店",
        area: "福井県",
        flavorChart: { brandId: 14, f1: 0.6, f2: 0.9, f3: 0.8, f4: 0.8, f5: 0.6, f6: 0.5 },
        tags: ["芳醇", "深み", "辛口"],
        rank: 14,
        score: 4.2,
        attack: 62,
        defense: 88,
        hp: 118,
        healing: 68,
        speed: 55,
        evasion: 58
      },
      {
        id: 15,
        name: "醸し人九平次 純米大吟醸",
        brewery: "萬乗醸造",
        area: "愛知県",
        flavorChart: { brandId: 15, f1: 0.9, f2: 0.7, f3: 0.5, f4: 0.6, f5: 0.7, f6: 0.8 },
        tags: ["華やか", "フルーティー", "甘口"],
        rank: 15,
        score: 4.4,
        attack: 82,
        defense: 68,
        hp: 102,
        healing: 58,
        speed: 72,
        evasion: 82
      }
    ];

    return mockCards.slice(0, limit);
  }

  // 検索機能
  static async searchSakeCards(query: string, limit: number = 50): Promise<SakeCard[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/sake-search?q=${encodeURIComponent(query)}&limit=${limit}`);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || 'サーバーエラーが発生しました');
      }
      
      const data = await response.json();
      return data.cards;
    } catch (error) {
      console.error('日本酒検索に失敗しました:', error);
      
      // フォールバック: モックデータから検索
      return this.searchMockSakeCards(query, limit);
    }
  }

  // モックデータから検索
  private static searchMockSakeCards(query: string, limit: number): SakeCard[] {
    if (!query.trim()) {
      return this.getMockSakeCards(limit);
    }

    const allMockCards = this.getMockSakeCards(100); // より多くのモックデータから検索
    const searchTerm = query.toLowerCase();
    
    const filteredCards = allMockCards.filter(card => 
      card.name.toLowerCase().includes(searchTerm) ||
      (card.brewery?.toLowerCase().includes(searchTerm) ?? false) ||
      (card.area?.toLowerCase().includes(searchTerm) ?? false) ||
      card.tags.some(tag => tag.toLowerCase().includes(searchTerm))
    );

    return filteredCards.slice(0, limit);
  }
}
