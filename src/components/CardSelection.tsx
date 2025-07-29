'use client';

import { useState, useEffect } from 'react';
import { SakeCard } from '@/types/sake';
import { SakenowaAPI } from '@/lib/sakenowa-api';
import SakeCardComponent from '@/components/SakeCard';

interface CardSelectionProps {
  onCardSelect: (card: SakeCard) => void;
  onBack: () => void;
}

export default function CardSelection({ onCardSelect, onBack }: CardSelectionProps) {
  const [cards, setCards] = useState<SakeCard[]>([]);
  const [filteredCards, setFilteredCards] = useState<SakeCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<SakeCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    loadCards();
  }, []);

  // 検索フィルタリング
  useEffect(() => {
    const performSearch = async () => {
      setIsSearching(true);
      try {
        // 常に検索APIを使用（検索語がない場合は全件取得）
        const searchResults = await SakenowaAPI.searchSakeCards(searchTerm.trim(), 200);
        setFilteredCards(searchResults);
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

  const loadCards = async () => {
    try {
      setLoading(true);
      setError(null);
      // 初期表示では検索APIを使用して全件取得
      const sakeCards = await SakenowaAPI.searchSakeCards('', 100);
      if (sakeCards.length === 0) {
        setError('日本酒データが見つかりませんでした');
      } else {
        setCards(sakeCards);
        setFilteredCards(sakeCards);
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
    setSelectedCard(card);
  };

  const handleConfirm = () => {
    if (selectedCard) {
      onCardSelect(selectedCard);
    }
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
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      {/* ヘッダー */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '2rem' 
      }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 'bold' }}>
          🍶 あなたの日本酒カードを選んでください
        </h2>
        <button
          onClick={onBack}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: 'transparent',
            color: 'var(--foreground)',
            border: '2px solid var(--foreground)',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          戻る
        </button>
      </div>

      {/* 検索ボックス */}
      <div style={{ marginBottom: '2rem' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          backgroundColor: '#f9f9f9',
          padding: '1rem',
          borderRadius: '8px',
          border: '1px solid #ddd'
        }}>
          <label style={{ 
            fontSize: '1rem', 
            fontWeight: 'bold',
            color: '#333',
            minWidth: '60px'
          }}>
            🔍 検索:
          </label>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="日本酒名、蔵元、地域、タグで検索...（全件から検索）"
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
              検索中...
            </div>
          )}
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              style={{
                padding: '0.5rem',
                backgroundColor: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.9rem'
              }}
            >
              クリア
            </button>
          )}
        </div>
        <p style={{ 
          marginTop: '0.5rem', 
          fontSize: '0.9rem', 
          color: '#555' 
        }}>
          {searchTerm ? 
            `「${searchTerm}」の検索結果: ${filteredCards.length}件（全データベースから検索）` :
            `${filteredCards.length}件の日本酒（全データベースから表示）`
          }
        </p>
      </div>

      {/* 選択されたカード情報 */}
      {selectedCard && (
        <div style={{
          backgroundColor: '#f0f8ff',
          border: '2px solid #4CAF50',
          borderRadius: '8px',
          padding: '1rem',
          marginBottom: '2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h3 style={{ margin: 0, color: '#4CAF50' }}>
              選択中: {selectedCard.name}
            </h3>
            <p style={{ margin: '0.5rem 0 0 0', color: '#444' }}>
              {selectedCard.brewery} ({selectedCard.area})
            </p>
          </div>
          <button
            onClick={handleConfirm}
            style={{
              padding: '1rem 2rem',
              fontSize: '1.1rem',
              fontWeight: 'bold',
              backgroundColor: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            この日本酒で戦う！
          </button>
        </div>
      )}

      {/* カード一覧 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
        gap: '1.5rem',
        marginBottom: '2rem'
      }}>
        {filteredCards.length > 0 ? (
          filteredCards.map((card) => (
            <SakeCardComponent
              key={card.id}
              card={card}
              isSelected={selectedCard?.id === card.id}
              onClick={() => handleCardClick(card)}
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
