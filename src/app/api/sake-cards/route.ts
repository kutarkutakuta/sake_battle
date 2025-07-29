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
  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get('limit') || '100');
  
  try {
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
      
      // APIエラーの詳細を取得
      const errors = [];
      if (!brandsRes.ok) errors.push(`brands: ${brandsRes.status} ${brandsRes.statusText}`);
      if (!flavorChartsRes.ok) errors.push(`flavorCharts: ${flavorChartsRes.status} ${flavorChartsRes.statusText}`);
      if (!breweriesRes.ok) errors.push(`breweries: ${breweriesRes.status} ${breweriesRes.statusText}`);
      if (!areasRes.ok) errors.push(`areas: ${areasRes.status} ${areasRes.statusText}`);
      if (!flavorTagsRes.ok) errors.push(`flavorTags: ${flavorTagsRes.status} ${flavorTagsRes.statusText}`);
      if (!brandFlavorTagsRes.ok) errors.push(`brandFlavorTags: ${brandFlavorTagsRes.status} ${brandFlavorTagsRes.statusText}`);
      if (!rankingsRes.ok) errors.push(`rankings: ${rankingsRes.status} ${rankingsRes.statusText}`);
      
      throw new Error(`API requests failed: ${errors.join(', ')}`);
    }

    // JSONデータを取得
    const brandsData = await brandsRes.json();
    const flavorChartsData = await flavorChartsRes.json();
    const breweriesData = await breweriesRes.json();
    const areasData = await areasRes.json();
    const flavorTagsData = await flavorTagsRes.json();
    const brandFlavorTagsData = await brandFlavorTagsRes.json();
    const rankingsData = await rankingsRes.json();

    // デバッグ用ログ
    console.log('API responses:', {
      brands: Array.isArray(brandsData?.brands) ? brandsData.brands.length : 'undefined',
      flavorChart: Array.isArray(flavorChartsData?.flavorChart) ? flavorChartsData.flavorChart.length : 'undefined',
      breweries: Array.isArray(breweriesData?.breweries) ? breweriesData.breweries.length : 'undefined',
      areas: Array.isArray(areasData?.areas) ? areasData.areas.length : 'undefined',
      tags: Array.isArray(flavorTagsData?.tags) ? flavorTagsData.tags.length : 'undefined',
      brandFlavorTags: Array.isArray(brandFlavorTagsData?.flavorTags) ? brandFlavorTagsData.flavorTags.length : 'undefined',
      rankings: rankingsData?.overall ? rankingsData.overall.length : 'undefined'
    });

    const brands = brandsData?.brands || [];
    const flavorChart = flavorChartsData?.flavorChart || [];
    const breweries = breweriesData?.breweries || [];
    const areas = areasData?.areas || [];
    const tags = flavorTagsData?.tags || [];
    const brandFlavorTags = brandFlavorTagsData?.flavorTags || [];
    const rankings = rankingsData || { overall: [] };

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

    // フレーバーチャートがある銘柄のみを対象にしてSakeCardを生成
    const sakeCards = (brands as SakeBrand[])
      .filter((brand: SakeBrand) => flavorChartsMap.has(brand.id))
      .slice(0, Math.min(limit, 200)) // より多くのデータを取得可能に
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

    // APIデータが不足している場合はエラーを返す
    if (sakeCards.length === 0) {
      return NextResponse.json({
        error: '利用可能な日本酒データが見つかりません',
        message: 'フレーバーチャートが設定されている銘柄がありません'
      }, { status: 404 });
    }

    console.log(`Successfully retrieved ${sakeCards.length} sake cards from API`);
    return NextResponse.json({ 
      cards: sakeCards,
      total: sakeCards.length,
      source: 'sakenowa-api'
    });
  } catch (error) {
    console.error('Sake cards API error:', error);
    
    return NextResponse.json({ 
      error: 'さけのわAPIからのデータ取得に失敗しました',
      details: error instanceof Error ? error.message : 'Unknown error',
      message: 'しばらく時間をおいてから再度お試しください'
    }, { status: 503 });
  }
}
