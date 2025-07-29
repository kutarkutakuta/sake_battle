'use client';

import { useState, useEffect } from 'react';
import { SakeCard } from '@/types/sake';
import { SakenowaAPI } from '@/lib/sakenowa-api';
import SakeCardComponent from '@/components/SakeCard';

interface CardSelectionProps {
  onCardSelect: (card: SakeCard) => void;
  onBack: () => void;
  excludeCardId?: number;
  title?: string;
}

export default function CardSelection({ onCardSelect, onBack, excludeCardId, title }: CardSelectionProps) {
  const [cards, setCards] = useState<SakeCard[]>([]);
  const [filteredCards, setFilteredCards] = useState<SakeCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    loadCards();
  }, []);

  // 検索フィルタリング
  useEffect(() => {
    const performSearch = async () => {
      setIsSearching(true);
      try {
        // 常に検索APIを使用（検索語がない場合は全件取得）
        const searchResults = await SakenowaAPI.searchSakeCards(searchTerm.trim(), 50);
        // excludeCardIdが指定されている場合はそのカードを除外
        const filteredResults = excludeCardId 
          ? searchResults.filter(card => card.id !== excludeCardId)
          : searchResults;
        setFilteredCards(filteredResults);
      } catch (error) {
        console.error('検索エラー:', error);
        // エラーの場合はローカルフィルタリングにフォールバック
        if (!searchTerm.trim()) {
          setFilteredCards(cards);
        } else {
          const filtered = cards.filter(card => 
            card.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (card.brewery?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false) ||
            (card.area?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false)
          );
          setFilteredCards(filtered);
        }
      } finally {
        setIsSearching(false);
      }
    };

    // デバウンス処理（500ms待機）
    const debounceTimer = setTimeout(performSearch, 500);
    return () => clearTimeout(debounceTimer);
  }, [searchTerm]); // cardsへの依存を削除

  // 検索結果が更新された時にスクロールを上に戻す
  useEffect(() => {
    // ページの一番上にスクロール
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [filteredCards]);

  const loadCards = async () => {
    try {
      setLoading(true);
      setError(null);
      // 初期表示では少数のカードで高速表示
      const sakeCards = await SakenowaAPI.searchSakeCards('', 20);
      if (sakeCards.length === 0) {
        setError('日本酒データが見つかりませんでした');
      } else {
        // excludeCardIdが指定されている場合はそのカードを除外
        const filteredSakeCards = excludeCardId 
          ? sakeCards.filter(card => card.id !== excludeCardId)
          : sakeCards;
        setCards(filteredSakeCards);
        setFilteredCards(filteredSakeCards);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '不明なエラーが発生しました';
      setError(`日本酒カードの読み込みに失敗しました: ${errorMessage}`);
      console.error('Card loading error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCardClick = (card: SakeCard) => {
    onCardSelect(card);
  };

  const handleBreweryClick = (brewery: string) => {
    setSearchTerm(brewery);
  };

  const handleTagClick = (tag: string) => {
    setSearchTerm(tag);
  };

  const handleAreaClick = (area: string) => {
    setSearchTerm(area);
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '60vh',
        flexDirection: 'column',
        gap: '1rem'
      }}>
        <div style={{
          width: '50px',
          height: '50px',
          border: '3px solid #f3f3f3',
          borderTop: '3px solid #4CAF50',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }}></div>
        <p>日本酒データを読み込み中...</p>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '60vh',
        flexDirection: 'column',
        gap: '1rem',
        color: '#f44336'
      }}>
        <p>{error}</p>
        <button
          onClick={loadCards}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          再試行
        </button>
      </div>
    );
  }

  return (
    <div style={{ 
      padding: isMobile ? '1rem' : '2rem', 
      maxWidth: '1200px', 
      margin: '0 auto',
      boxSizing: 'border-box'
    }}>
      {/* ヘッダー */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        marginBottom: isMobile ? '1rem' : '2rem',
        textAlign: 'center'
      }}>
        <h2 style={{ 
          fontSize: isMobile ? '1.3rem' : '2rem', 
          fontWeight: 'bold',
          margin: 0,
          lineHeight: '1.2'
        }}>
          {title || '🍶 あなたの日本酒を選んでください'}
        </h2>
      </div>

      {/* 検索ボックス */}
      <div style={{ marginBottom: isMobile ? '1rem' : '2rem' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: isMobile ? '0.3rem' : '0.5rem',
          backgroundColor: '#f9f9f9',
          padding: isMobile ? '0.8rem' : '1rem',
          borderRadius: '8px',
          border: '1px solid #ddd',
          flexDirection: 'row'
        }}>
          <label style={{ 
            fontSize: isMobile ? '0.9rem' : '1rem', 
            fontWeight: 'bold',
            color: '#333',
            minWidth: 'auto',
            flexShrink: 0
          }}>
            🔍
          </label>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="銘柄、蔵元、地域、タグで検索"
            style={{
              flex: 1,
              padding: '0.5rem',
              fontSize: '1rem',
              border: '1px solid #ccc',
              borderRadius: '4px',
              outline: 'none'
            }}
          />
          {isSearching && (
            <div style={{
              padding: '0.5rem',
              color: '#4CAF50',
              fontSize: '0.9rem'
            }}>
              ⏳
            </div>
          )}
          {searchTerm && !isSearching && (
            <button
              onClick={() => setSearchTerm('')}
              style={{
                padding: '0.3rem 0.6rem',
                backgroundColor: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '50%',
                cursor: 'pointer',
                fontSize: '1rem',
                fontWeight: 'bold',
                width: '2rem',
                height: '2rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#d32f2f';
                e.currentTarget.style.transform = 'scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#f44336';
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              ×
            </button>
          )}
        </div>
        <p style={{ 
          marginTop: '0.5rem', 
          fontSize: '0.9rem', 
          color: '#ccc' 
        }}>
          {searchTerm ? 
            `「${searchTerm}」の検索結果: ${filteredCards.length}件` :
            `${filteredCards.length}件の日本酒`
          }
        </p>
      </div>

      {/* カード一覧 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(300px, 1fr))',
        gap: isMobile ? '1rem' : '1.5rem',
        marginBottom: isMobile ? '1rem' : '2rem',
        justifyItems: 'center'
      }}>
        {filteredCards.length > 0 ? (
          filteredCards.map((card) => (
            <SakeCardComponent
              key={card.id}
              card={card}
              isSelected={false}
              onClick={() => handleCardClick(card)}
              onBreweryClick={handleBreweryClick}
              onTagClick={handleTagClick}
              onAreaClick={handleAreaClick}
            />
          ))
        ) : (
          <div style={{
            gridColumn: '1 / -1',
            textAlign: 'center',
            padding: '3rem',
            color: '#666',
            fontSize: '1.1rem'
          }}>
            <p>「{searchTerm}」に一致する日本酒が見つかりませんでした</p>
            <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>
              検索条件を変更してお試しください
            </p>
          </div>
        )}
      </div>

      {/* フッター */}
      <div style={{
        textAlign: 'center',
        padding: '2rem',
        borderTop: '1px solid #eee',
        color: '#444',
        fontSize: '0.9rem'
      }}>
        <p>
          データ提供: 
          <a 
            href="https://sakenowa.com" 
            target="_blank" 
            rel="noopener noreferrer"
            style={{ color: '#4CAF50', textDecoration: 'none', marginLeft: '0.5rem' }}
          >
            さけのわ
          </a>
        </p>
      </div>
    </div>
  );
}
