import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    console.log('[DEBUG] Debug endpoint called');
    
    // 個別にAPIをテスト
    const brandsRes = await fetch('https://muro.sakenowa.com/sakenowa-data/api/brands');
    console.log('[DEBUG] Brands API status:', brandsRes.status);
    
    if (!brandsRes.ok) {
      return NextResponse.json({ error: 'Brands API failed', status: brandsRes.status });
    }
    
    const brandsData = await brandsRes.json();
    console.log('[DEBUG] Brands data structure:', {
      hasBrands: !!brandsData.brands,
      brandsLength: brandsData.brands?.length || 0,
      firstBrand: brandsData.brands?.[0]
    });
    
    // フレーバーチャートもテスト
    const flavorChartsRes = await fetch('https://muro.sakenowa.com/sakenowa-data/api/flavor-charts');
    console.log('[DEBUG] FlavorCharts API status:', flavorChartsRes.status);
    
    if (!flavorChartsRes.ok) {
      return NextResponse.json({ error: 'FlavorCharts API failed', status: flavorChartsRes.status });
    }
    
    const flavorChartsData = await flavorChartsRes.json();
    console.log('[DEBUG] FlavorCharts data structure:', {
      hasFlavorChart: !!flavorChartsData.flavorChart,
      flavorChartLength: flavorChartsData.flavorChart?.length || 0,
      firstFlavorChart: flavorChartsData.flavorChart?.[0]
    });
    
    return NextResponse.json({
      success: true,
      brandsCount: brandsData.brands?.length || 0,
      flavorChartsCount: flavorChartsData.flavorChart?.length || 0,
      message: 'Debug completed successfully'
    });
    
  } catch (error) {
    console.error('[DEBUG] Error:', error);
    return NextResponse.json(
      { 
        error: 'Debug failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
