import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch('https://muro.sakenowa.com/sakenowa-data/api/brand-flavor-tags');
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }
    
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Brand flavor tags API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch brand flavor tags data' },
      { status: 500 }
    );
  }
}
