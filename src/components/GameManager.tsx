'use client';

import { useState } from 'react';
import { SakeCard } from '@/types/sake';
import CardSelection from '@/components/CardSelection';
import BattleArena from '@/components/BattleArena';
import { SakenowaAPI } from '@/lib/sakenowa-api';

type GameState = 'menu' | 'cardSelection' | 'battle' | 'result';

interface GameResult {
  winner: 'player' | 'opponent';
  playerCard: SakeCard;
  opponentCard: SakeCard;
}

export default function GameManager() {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [playerCard, setPlayerCard] = useState<SakeCard | null>(null);
  const [opponentCard, setOpponentCard] = useState<SakeCard | null>(null);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);

  const startGame = () => {
    setGameState('cardSelection');
  };

  const showRules = () => {
    alert(`🍶 日本酒バトル ルール説明

1. あなたの日本酒カードを選択します
2. ランダムで選ばれた相手と戦います
3. ターン制で攻撃または回復を選択できます
4. HPが0になった方が負けです

📊 ステータス説明:
• 華やか → 攻撃力
• 芳醇 → 防御力  
• 重厚 → HP
• 穏やか → 回復力
• ドライ → 速度（先攻判定）
• 軽快 → 回避率

戦略的にカードを選んでバトルを楽しもう！`);
  };

  const handleCardSelect = async (card: SakeCard) => {
    setPlayerCard(card);
    
    try {
      // 少数のカードを取得して、ランダムで相手を選択
      const allCards = await SakenowaAPI.getSakeCards(20);
      const filteredCards = allCards.filter(c => c.id !== card.id);
      
      if (filteredCards.length === 0) {
        // フィルター後にカードがない場合のフォールバック
        throw new Error('対戦相手が見つかりませんでした');
      }
      
      const randomOpponent = filteredCards[Math.floor(Math.random() * filteredCards.length)];
      setOpponentCard(randomOpponent);
      setGameState('battle');
    } catch (error) {
      console.error('対戦相手選択エラー:', error);
      alert('相手の選択に失敗しました。もう一度お試しください。');
    }
  };

  const handleBattleEnd = (winner: 'player' | 'opponent') => {
    if (playerCard && opponentCard) {
      setGameResult({
        winner,
        playerCard,
        opponentCard
      });
      setGameState('result');
    }
  };

  const resetGame = () => {
    setGameState('menu');
    setPlayerCard(null);
    setOpponentCard(null);
    setGameResult(null);
  };

  const playAgain = () => {
    setGameState('cardSelection');
    setOpponentCard(null);
    setGameResult(null);
  };

  if (gameState === 'menu') {
    return (
      <div style={{ 
        fontFamily: 'Arial, sans-serif',
        display: 'grid',
        gridTemplateRows: '20px 1fr 20px',
        alignItems: 'center',
        justifyItems: 'center',
        minHeight: '100vh',
        padding: '2rem 1rem',
        gap: '4rem'
      }}>
        <main style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '2rem',
          gridRowStart: 2,
          alignItems: 'center',
          textAlign: 'center'
        }}>
          <h1 style={{
            fontSize: '3rem',
            fontWeight: 'bold',
            color: 'var(--foreground)',
            marginBottom: '1rem'
          }}>
            🍶 Sake Battle
          </h1>
          
          <p style={{
            fontSize: '1.2rem',
            color: 'var(--foreground)',
            opacity: 0.8,
            maxWidth: '600px',
            lineHeight: '1.6'
          }}>
            日本酒のフレーバーチャートを使ったカードバトルゲーム
            <br />
            さけのわデータを活用した戦略的カードゲームです
          </p>

          <div style={{
            display: 'flex',
            gap: '1rem',
            flexDirection: 'column',
            alignItems: 'center'
          }}>
            <button 
              onClick={startGame}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.1rem',
                fontWeight: 'bold',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'background-color 0.3s'
              }}
            >
              ゲームを開始
            </button>
            
            <button 
              onClick={showRules}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.1rem',
                backgroundColor: 'transparent',
                color: 'var(--foreground)',
                border: '2px solid var(--foreground)',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'all 0.3s'
              }}
            >
              ルール説明
            </button>
          </div>
        </main>
        
        <footer style={{
          gridRowStart: 3,
          display: 'flex',
          gap: '1.5rem',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.9rem'
        }}>
          <a
            href="https://sakenowa.com"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              color: 'var(--foreground)',
              textDecoration: 'none',
              opacity: 0.7,
              transition: 'opacity 0.3s'
            }}
          >
            🍶 さけのわデータを利用しています
          </a>
        </footer>
      </div>
    );
  }

  if (gameState === 'cardSelection') {
    return (
      <CardSelection 
        onCardSelect={handleCardSelect}
        onBack={resetGame}
      />
    );
  }

  if (gameState === 'battle' && playerCard && opponentCard) {
    return (
      <BattleArena
        playerCard={playerCard}
        opponentCard={opponentCard}
        onBattleEnd={handleBattleEnd}
        onBack={() => setGameState('cardSelection')}
      />
    );
  }

  if (gameState === 'result' && gameResult) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '2rem',
        minHeight: '100vh',
        justifyContent: 'center'
      }}>
        <div style={{
          textAlign: 'center',
          maxWidth: '600px',
          padding: '2rem',
          backgroundColor: gameResult.winner === 'player' ? '#e8f5e8' : '#ffeaea',
          borderRadius: '12px',
          border: `3px solid ${gameResult.winner === 'player' ? '#4CAF50' : '#f44336'}`
        }}>
          <h2 style={{
            fontSize: '2.5rem',
            marginBottom: '1rem',
            color: gameResult.winner === 'player' ? '#4CAF50' : '#f44336'
          }}>
            {gameResult.winner === 'player' ? '🎉 勝利！' : '😢 敗北...'}
          </h2>
          
          <p style={{
            fontSize: '1.2rem',
            marginBottom: '2rem',
            color: '#333'
          }}>
            {gameResult.winner === 'player' 
              ? `${gameResult.playerCard.name}が${gameResult.opponentCard.name}に勝利しました！`
              : `${gameResult.opponentCard.name}に敗北しました...`
            }
          </p>

          <div style={{
            display: 'flex',
            gap: '1rem',
            justifyContent: 'center',
            alignItems: 'center',
            flexWrap: 'wrap',
            width: '100%',
            margin: '0 auto'
          }}>
            <button
              onClick={playAgain}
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
              もう一度戦う
            </button>
            
            <button
              onClick={resetGame}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.1rem',
                fontWeight: 'bold',
                backgroundColor: '#f5f5f5',
                color: '#333',
                border: '2px solid #ccc',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'all 0.3s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#e0e0e0';
                e.currentTarget.style.borderColor = '#999';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
                e.currentTarget.style.borderColor = '#ccc';
              }}
            >
              メニューに戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
