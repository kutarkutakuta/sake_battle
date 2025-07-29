import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch('https://muro.sakenowa.com/sakenowa-data/api/flavor-charts');
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }
    
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Flavor charts API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch flavor charts data' },
      { status: 500 }
    );
  }
}
