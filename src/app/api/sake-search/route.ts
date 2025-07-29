import { NextRequest, NextResponse } from 'next/server';

interface SakeArea {
  id: number;
  name: string;
}

interface SakeBrand {
  id: number;
  name: string;
  breweryId?: number;
}

interface SakeBrewery {
  id: number;
  name: string;
  areaId: number;
}

interface FlavorChart {
  brandId: number;
  f1: number;
  f2: number;
  f3: number;
  f4: number;
  f5: number;
  f6: number;
}

interface FlavorTag {
  id: number;
  tag: string;
}

interface BrandFlavorTag {
  brandId: number;
  tagIds: number[];
}

interface RankingItem {
  rank: number;
  score: number;
  brandId: number;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');
    const limit = parseInt(searchParams.get('limit') || '100');
    const randomOrder = searchParams.get('random') === 'true';

    console.log(`[DEBUG] Search API called with query: "${query}", limit: ${limit}, random: ${randomOrder}`);

    // 並行してすべてのAPIからデータを取得
    const [
      brandsRes,
      flavorChartsRes,
      breweriesRes,
      areasRes,
      flavorTagsRes,
      brandFlavorTagsRes,
      rankingsRes
    ] = await Promise.all([
      fetch('https://muro.sakenowa.com/sakenowa-data/api/brands'),
      fetch('https://muro.sakenowa.com/sakenowa-data/api/flavor-charts'),
      fetch('https://muro.sakenowa.com/sakenowa-data/api/breweries'),
      fetch('https://muro.sakenowa.com/sakenowa-data/api/areas'),
      fetch('https://muro.sakenowa.com/sakenowa-data/api/flavor-tags'),
      fetch('https://muro.sakenowa.com/sakenowa-data/api/brand-flavor-tags'),
      fetch('https://muro.sakenowa.com/sakenowa-data/api/rankings')
    ]);

    // レスポンスの確認
    if (!brandsRes.ok || !flavorChartsRes.ok || !breweriesRes.ok || 
        !areasRes.ok || !flavorTagsRes.ok || !brandFlavorTagsRes.ok || !rankingsRes.ok) {
      console.error('[DEBUG] API request failures:', {
        brands: brandsRes.status,
        flavorCharts: flavorChartsRes.status,
        breweries: breweriesRes.status,
        areas: areasRes.status,
        flavorTags: flavorTagsRes.status,
        brandFlavorTags: brandFlavorTagsRes.status,
        rankings: rankingsRes.status
      });
      throw new Error('One or more API requests failed');
    }

    console.log('[DEBUG] All API requests successful');

    // JSONデータを取得
    const brandsData = await brandsRes.json();
    const flavorChartsData = await flavorChartsRes.json();
    const breweriesData = await breweriesRes.json();
    const areasData = await areasRes.json();
    const flavorTagsData = await flavorTagsRes.json();
    const brandFlavorTagsData = await brandFlavorTagsRes.json();
    const rankingsData = await rankingsRes.json();

    const brands = brandsData?.brands || [];
    const flavorChart = flavorChartsData?.flavorCharts || [];
    const breweries = breweriesData?.breweries || [];
    const areas = areasData?.areas || [];
    const tags = flavorTagsData?.tags || [];
    const brandFlavorTags = brandFlavorTagsData?.flavorTags || [];
    const rankings = rankingsData || { overall: [] };

    console.log('[DEBUG] Data lengths:', {
      brands: brands.length,
      flavorChart: flavorChart.length,
      breweries: breweries.length,
      areas: areas.length,
      tags: tags.length,
      brandFlavorTags: brandFlavorTags.length,
      rankings: rankings.overall?.length || 0
    });

    // データ検証
    if (!Array.isArray(brands) || !Array.isArray(flavorChart)) {
      throw new Error(`Invalid data structure: brands=${Array.isArray(brands)}, flavorChart=${Array.isArray(flavorChart)}`);
    }

    // データをマップに変換
    const breweriesMap = new Map<number, SakeBrewery>(breweries.map((b: SakeBrewery) => [b.id, b]));
    const areasMap = new Map<number, SakeArea>(areas.map((a: SakeArea) => [a.id, a]));
    const flavorChartsMap = new Map<number, FlavorChart>(flavorChart.map((fc: FlavorChart) => [fc.brandId, fc]));
    const flavorTagsMap = new Map<number, FlavorTag>(tags.map((ft: FlavorTag) => [ft.id, ft]));
    const brandFlavorTagsMap = new Map<number, BrandFlavorTag>(brandFlavorTags.map((bft: BrandFlavorTag) => [bft.brandId, bft]));
    const rankingsMap = new Map<number, RankingItem>(rankings.overall.map((r: RankingItem) => [r.brandId, r]));

    // フレーバーチャートがある銘柄から候補を取得
    let candidateBrands = (brands as SakeBrand[])
      .filter((brand: SakeBrand) => flavorChartsMap.has(brand.id));

    console.log(`[DEBUG] Brands with flavor charts: ${candidateBrands.length} out of ${brands.length} total brands`);

    // 検索フィルタリング
    if (query && query.trim() !== '') {
      const searchTerm = query.toLowerCase();
      candidateBrands = candidateBrands.filter((brand: SakeBrand) => {
        const brewery = brand.breweryId ? breweriesMap.get(brand.breweryId) : undefined;
        const area = brewery ? areasMap.get(brewery.areaId) : undefined;
        const brandFlavorTag = brandFlavorTagsMap.get(brand.id);
        
        const tagsList = brandFlavorTag 
          ? brandFlavorTag.tagIds.map((tagId: number) => flavorTagsMap.get(tagId)?.tag || '').filter(Boolean)
          : [];

        return brand.name.toLowerCase().includes(searchTerm) ||
               (brewery?.name?.toLowerCase().includes(searchTerm) ?? false) ||
               (area?.name?.toLowerCase().includes(searchTerm) ?? false) ||
               tagsList.some(tag => tag.toLowerCase().includes(searchTerm));
      });
    }

    // ソート処理：ランダム対戦またはパラメータ無しの初期表示の場合はシャッフル、それ以外はランキング順
    if (randomOrder || (!query && !searchParams.get('random'))) {
      // Fisher-Yatesアルゴリズムでシャッフル
      for (let i = candidateBrands.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidateBrands[i], candidateBrands[j]] = [candidateBrands[j], candidateBrands[i]];
      }
    } else {
      // ランキングでソートして上位を優先
      candidateBrands.sort((a: SakeBrand, b: SakeBrand) => {
        const rankA = rankingsMap.get(a.id)?.rank || Number.MAX_SAFE_INTEGER;
        const rankB = rankingsMap.get(b.id)?.rank || Number.MAX_SAFE_INTEGER;
        return rankA - rankB;
      });
    }

    // SakeCardを生成
    const sakeCards = candidateBrands
      .slice(0, limit)
      .map((brand: SakeBrand) => {
        const flavorChartData = flavorChartsMap.get(brand.id)!;
        const brewery = brand.breweryId ? breweriesMap.get(brand.breweryId) : undefined;
        const area = brewery ? areasMap.get(brewery.areaId) : undefined;
        const brandFlavorTag = brandFlavorTagsMap.get(brand.id);
        const ranking = rankingsMap.get(brand.id);
        
        const tagsList = brandFlavorTag 
          ? brandFlavorTag.tagIds.map((tagId: number) => flavorTagsMap.get(tagId)?.tag || '').filter(Boolean)
          : [];

        // フレーバー値をバトル用ステータスに変換（0-1の値を1-100にスケール）
        const attack = Math.round(flavorChartData.f1 * 100);
        const defense = Math.round(flavorChartData.f2 * 100);
        const hp = Math.round(flavorChartData.f3 * 100) + 50; // HPは最低50保証
        const healing = Math.round(flavorChartData.f4 * 100);
        const speed = Math.round(flavorChartData.f5 * 100);
        const evasion = Math.round(flavorChartData.f6 * 100);

        return {
          id: brand.id,
          name: brand.name,
          brewery: brewery?.name,
          area: area?.name,
          flavorChart: flavorChartData,
          tags: tagsList,
          rank: ranking?.rank,
          score: ranking?.score,
          attack,
          defense,
          hp,
          healing,
          speed,
          evasion
        };
      });

    if (sakeCards.length === 0) {
      return NextResponse.json({
        cards: [],
        total: 0,
        query: query,
        message: query ? `「${query}」に一致する日本酒が見つかりませんでした` : '利用可能な日本酒データが見つかりません'
      });
    }

    console.log(`Search API: Retrieved ${sakeCards.length} sake cards from API${query ? ` for query: ${query}` : ''}`);
    return NextResponse.json({
      cards: sakeCards,
      total: candidateBrands.length,
      query: query,
      source: 'sakenowa-api'
    });

  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json(
      { 
        error: 'さけのわAPIからの検索に失敗しました',
        details: error instanceof Error ? error.message : 'Unknown error',
        message: 'しばらく時間をおいてから再度お試しください'
      },
      { status: 503 }
    );
  }
}
