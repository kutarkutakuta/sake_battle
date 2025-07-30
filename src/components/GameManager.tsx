'use client';

import { useState, useEffect } from 'react';
import { SakeCard } from '@/types/sake';
import CardSelection from '@/components/CardSelection';
import BattleArena from '@/components/BattleArena';
import { SakenowaAPI } from '@/lib/sakenowa-api';

type GameState = 'menu' | 'cardSelection' | 'battle' | 'result';

interface GameResult {
  winner: 'player' | 'opponent';
  playerCard: SakeCard;
  opponentCard: SakeCard;
  turnCount: number;
  battleLog: string[];
  finalTechnique?: string; // 最後の技名を追加
}

export default function GameManager() {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [playerCard, setPlayerCard] = useState<SakeCard | null>(null);
  const [opponentCard, setOpponentCard] = useState<SakeCard | null>(null);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [selectionStep, setSelectionStep] = useState<'player' | 'opponent'>('player');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const startGame = () => {
    setGameState('cardSelection');
    setSelectionStep('player');
  };

  const showRules = () => {
    alert(`🍶 日本酒バトル ー Sake Battler ー ルール説明

1. あなたの日本酒カードを選択します
2. 対戦相手を選択します
3. ターン制で攻撃または回復を選択できます
4. 攻撃または回避時に酔いゲージが増えます
5. 回復で酔いゲージが減ります。使い過ぎに注意
6. 酔いゲージが溜まると奥義が発動可能になります
7. HPが0になった方が負けです

📊 ステータス説明:
• 華やか:　攻撃↑↑　防御↓　技発動率↑
• 芳醇:　攻撃↑　防御↑　HP↑　回避率↑
• 重厚:　防御↑↑↑　HP↑↑　回避率↓
• 穏やか:　防御↑↑　回復↑
• ドライ:　攻撃↑　防御↓　技発動率↑↑
• 軽快:　攻撃↑　防御↓↓　先制率↑　回避率↑↑

⭐ 人気度システム:
• スコア3.5以上の日本酒には軽微な人気補正が適用されます
• 人気補正により各ステータスがわずかに強化されます
• 強敵と対戦では高評価の日本酒と戦えます

戦略的にカードを選んでバトルを楽しもう！`);
  };

  const handleCardSelect = (card: SakeCard) => {
    if (selectionStep === 'player') {
      setPlayerCard(card);
      setSelectionStep('opponent');
      // 自分のカード選択後にスクロールを上部に移動
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setOpponentCard(card);
      setGameState('battle');
      // 対戦相手選択後にもスクロールを上部に移動
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCancelSelection = () => {
    if (selectionStep === 'opponent') {
      setPlayerCard(null);
      setSelectionStep('player');
    }
  };

  const handleRandomOpponent = async () => {
    if (!playerCard) return;
    
    try {
      // 少数のカードを取得して、ランダムで相手を選択（ランダムオーダーで取得）
      const allCards = await SakenowaAPI.getSakeCards(20, true);
      const filteredCards = allCards.filter(c => c.id !== playerCard.id);
      
      if (filteredCards.length === 0) {
        // フィルター後にカードがない場合のフォールバック
        throw new Error('対戦相手が見つかりませんでした');
      }
      
      const randomOpponent = filteredCards[Math.floor(Math.random() * filteredCards.length)];
      setOpponentCard(randomOpponent);
      setGameState('battle');
      // ランダム対戦相手選択後にスクロールを上部に移動
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error('対戦相手選択エラー:', error);
      alert('相手の選択に失敗しました。もう一度お試しください。');
    }
  };

  const handleStrongOpponent = async () => {
    if (!playerCard) return;
    
    try {
      // より多くのカードを取得して、強敵を探す
      const allCards = await SakenowaAPI.getSakeCards(100);
      let strongCards = allCards.filter(c => 
        c.id !== playerCard.id && 
        c.rank && 
        c.rank <= 5  // 5位以上に条件を緩和
      );
      
      // 5位以内が見つからない場合は10位以内で再検索
      if (strongCards.length === 0) {
        strongCards = allCards.filter(c => 
          c.id !== playerCard.id && 
          c.rank && 
          c.rank <= 10
        );
      }
      
      // それでも見つからない場合は、ランキング上位のカード（rankがある）を対象に
      if (strongCards.length === 0) {
        strongCards = allCards.filter(c => 
          c.id !== playerCard.id && 
          c.rank  // rankがあるカードなら強敵とみなす
        );
      }
      
      // 最終的に見つからない場合は通常のランダム選択にフォールバック
      if (strongCards.length === 0) {
        alert('現在強敵が見つかりません。ランダム対戦をお試しください。');
        return;
      }
      
      const strongOpponent = strongCards[Math.floor(Math.random() * strongCards.length)];
      setOpponentCard(strongOpponent);
      setGameState('battle');
      // 強敵選択後にスクロールを上部に移動
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error('強敵選択エラー:', error);
      alert('強敵の選択に失敗しました。ランダム対戦をお試しください。');
    }
  };

  const handlePopularOpponent = async () => {
    if (!playerCard) return;
    
    try {
      // より多くのカードを取得して、人気酒を探す
      const allCards = await SakenowaAPI.getSakeCards(100);
      let popularCards = allCards.filter(c => 
        c.id !== playerCard.id && 
        c.score && 
        c.score >= 4.2  // スコア4.2以上の人気酒
      );
      
      // 4.2以上が見つからない場合は4.0以上で再検索
      if (popularCards.length === 0) {
        popularCards = allCards.filter(c => 
          c.id !== playerCard.id && 
          c.score && 
          c.score >= 4.0  // スコア4.0以上で再検索
        );
      }
      
      // それでも見つからない場合は、スコアがあるカード（人気がある）を対象に
      if (popularCards.length === 0) {
        popularCards = allCards.filter(c => 
          c.id !== playerCard.id && 
          c.score  // scoreがあるカードなら人気酒とみなす
        );
      }
      
      // 最終的に見つからない場合は通常のランダム選択にフォールバック
      if (popularCards.length === 0) {
        alert('現在人気酒が見つかりません。ランダム対戦をお試しください。');
        return;
      }
      
      const popularOpponent = popularCards[Math.floor(Math.random() * popularCards.length)];
      setOpponentCard(popularOpponent);
      setGameState('battle');
    } catch (error) {
      console.error('人気酒選択エラー:', error);
      alert('人気酒の選択に失敗しました。ランダム対戦をお試しください。');
    }
  };

  const handleBattleEnd = (winner: 'player' | 'opponent', turnCount: number, battleLog: string[], finalTechnique?: string) => {
    if (playerCard && opponentCard) {
      setGameResult({
        winner,
        playerCard,
        opponentCard,
        turnCount,
        battleLog,
        finalTechnique
      });
      setGameState('result');
    }
  };

  const handleBackFromBattle = () => {
    // バトル画面からカード選択画面に戻る
    setGameState('cardSelection');
    setSelectionStep('opponent');
    // opponentCardをクリアして再選択可能にする
    setOpponentCard(null);
  };

  const resetGame = () => {
    setGameState('menu');
    setPlayerCard(null);
    setOpponentCard(null);
    setGameResult(null);
    setSelectionStep('player');
  };

  const playAgain = () => {
    // 同じ対戦相手で再戦するため、opponentCardを保持
    setGameState('battle');
    setGameResult(null);
  };

  const shareToX = () => {
    if (!gameResult) return;
    
    const resultText = gameResult.winner === 'player' ? '勝利' : '敗北';
    const emoji = gameResult.winner === 'player' ? '🎉' : '😢';
    
    // 最後の技情報を使用
    let finalTechniqueText = '';
    if (gameResult.finalTechnique) {
      if (gameResult.winner === 'player') {
        finalTechniqueText = `\n🗡️ 決め技: ${gameResult.finalTechnique}`;
      } else {
        finalTechniqueText = `\n💀 やられた技: ${gameResult.finalTechnique}`;
      }
    }
    
    const tweetText = `${emoji} 日本酒バトルで${resultText}！
🍶 ${gameResult.playerCard.name} vs ${gameResult.opponentCard.name}
⚔️ ${gameResult.turnCount}ターンで決着
🏆 勝者: ${gameResult.winner === 'player' ? gameResult.playerCard.name : gameResult.opponentCard.name}${finalTechniqueText}

#日本酒バトル
https://sake-battle.vercel.app/`;

    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(url, '_blank', 'width=550,height=420');
  };

  if (gameState === 'menu') {
    return (
      <div style={{ 
        fontFamily: 'Arial, sans-serif',
        display: 'grid',
        gridTemplateRows: '10px 1fr auto',
        alignItems: 'start',
        justifyItems: 'center',
        minHeight: isMobile ? '100dvh' : '100vh',
        padding: isMobile ? '0.5rem 0.5rem 1rem' : '1rem 1rem',
        gap: isMobile ? '1rem' : '2rem',
        boxSizing: 'border-box'
      }}>
        <main style={{
          display: 'flex',
          flexDirection: 'column',
          gap: isMobile ? '1rem' : '1.5rem',
          gridRowStart: 2,
          alignItems: 'center',
          textAlign: 'center',
          width: '100%',
          maxWidth: '600px',
          paddingTop: isMobile ? '7rem' : '8rem'
        }}>
          <h1 style={{
            fontSize: isMobile ? '2rem' : '3rem',
            fontWeight: 'bold',
            color: 'var(--foreground)',
            marginBottom: isMobile ? '0.3rem' : '0.5rem',
            lineHeight: '1.2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: '0.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <img 
                src="/icon.png" 
                alt="日本酒バトル"
                style={{
                  width: isMobile ? '5rem' : '6rem',
                  height: isMobile ? '5rem' : '6rem',
                  objectFit: 'contain'
                }}
              />
              日本酒バトル
            </div>
            <span style={{fontSize: '0.7em'}}>ー Sake Battler ー</span>
          </h1>
          
          <p style={{
            fontSize: isMobile ? '1rem' : '1.2rem',
            color: 'var(--foreground)',
            opacity: 0.8,
            maxWidth: '100%',
            lineHeight: '1.6',
            padding: isMobile ? '0 1rem' : '0'
          }}>
            日本酒のフレーバーチャートを使ったカードバトルゲーム
            <br />
            さけのわデータを活用した戦略的カードゲームです
          </p>

          <div style={{
            display: 'flex',
            gap: isMobile ? '0.8rem' : '1rem',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%'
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
          fontSize: '0.9rem',
          paddingBottom: isMobile ? '1rem' : '0.5rem',
          marginTop: isMobile ? '1rem' : '0'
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
          <a
            href="https://x.com/kutakutakutar"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              marginLeft: '0.7rem',
              color: 'var(--foreground)',
              textDecoration: 'none',
              opacity: 0.7,
              transition: 'opacity 0.3s'
            }}
          >
            <span style={{fontWeight: 'bold'}}>@kutakutakutar</span>
            <span style={{marginLeft: '0.3rem', fontSize: '1.1em'}}>🐦</span>
          </a>
        </footer>
      </div>
    );
  }

  if (gameState === 'cardSelection') {
    return (
      <div style={{
        padding: isMobile ? '1rem 0.5rem' : '1.5rem 1rem',
        minHeight: '100vh',
        backgroundColor: 'var(--background)'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto'
        }}>
          {/* ナビゲーションボタン */}
          <div style={{ 
            marginBottom: isMobile ? '1rem' : '1.5rem',
            display: 'flex',
            gap: '1rem',
            flexWrap: 'wrap',
            alignItems: 'center'
          }}>
            {selectionStep === 'opponent' ? (
              <>
                <button
                  onClick={handleCancelSelection}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: 'transparent',
                    color: 'var(--foreground)',
                    border: '2px solid var(--foreground)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    minWidth: '80px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  ← 戻る
                </button>
                
                <button
                  onClick={resetGame}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: 'transparent',
                    color: 'var(--foreground)',
                    border: '2px solid var(--foreground)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    minWidth: '80px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  🏠 ホーム
                </button>
              </>
            ) : (
              <button
                onClick={resetGame}
                style={{
                  padding: '8px 16px',
                  backgroundColor: 'transparent',
                  color: 'var(--foreground)',
                  border: '2px solid var(--foreground)',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '0.9rem',
                  minWidth: '80px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                🏠 ホーム
              </button>
            )}
          </div>

          {playerCard && selectionStep === 'opponent' && (
            <div style={{
              backgroundColor: '#f0f0f0',
              padding: isMobile ? '0.8rem' : '1rem',
              borderRadius: '8px',
              marginBottom: isMobile ? '1rem' : '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <h3 style={{ marginBottom: '0.3rem', color: '#4CAF50', fontSize: '1.1rem' }}>あなたの酒</h3>
                <p style={{ color: '#666', margin: 0 }}>{playerCard.name} ({playerCard.brewery} - {playerCard.area})</p>
              </div>
            </div>
          )}

          {playerCard && selectionStep === 'opponent' && (
            <div style={{
              display: 'flex', 
              gap: '1rem', 
              flexWrap: 'wrap',
              justifyContent: 'center',
              marginBottom: isMobile ? '1.5rem' : '2rem'
            }}>
              <button
                onClick={handleRandomOpponent}
                style={{
                  padding: isMobile ? '0.8rem 1.5rem' : '1rem 2rem',
                  fontSize: isMobile ? '1rem' : '1.1rem',
                  fontWeight: 'bold',
                  backgroundColor: '#FF9800',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'background-color 0.3s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#F57C00';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#FF9800';
                }}
              >
                🎲 ランダム対戦
              </button>
              
              <button
                onClick={handleStrongOpponent}
                style={{
                  padding: isMobile ? '0.8rem 1.5rem' : '1rem 2rem',
                  fontSize: isMobile ? '1rem' : '1.1rem',
                  fontWeight: 'bold',
                  backgroundColor: '#f44336',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'background-color 0.3s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#d32f2f';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#f44336';
                }}
              >
                ⚔️ 強敵と対戦
              </button>
            </div>
          )}

          <CardSelection 
            onCardSelect={handleCardSelect}
            onBack={selectionStep === 'opponent' ? handleCancelSelection : resetGame}
            excludeCardId={selectionStep === 'opponent' ? playerCard?.id : undefined}
            title={selectionStep === 'player' ? '🍶 あなたの日本酒カードを選んでください' : '🍶 対戦相手を選んでください'}
          />
        </div>
      </div>
    );
  }

  if (gameState === 'battle' && playerCard && opponentCard) {
    return (
      <BattleArena
        playerCard={playerCard}
        opponentCard={opponentCard}
        onBattleEnd={handleBattleEnd}
        onBack={handleBackFromBattle}
        onHome={resetGame}
        isMobile={isMobile}
      />
    );
  }

  if (gameState === 'result' && gameResult) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: isMobile ? '1rem 0.5rem' : '1.5rem 1rem',
        minHeight: '100vh',
        boxSizing: 'border-box'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box'
        }}>
          {/* ナビゲーションボタン */}
          <div style={{ 
            marginBottom: isMobile ? '2rem' : '3rem',
            display: 'flex',
            gap: isMobile ? '1rem' : '1.5rem',
            alignItems: 'center',
            flexWrap: 'wrap'
          }}>
            <button
              onClick={() => {
                setGameState('cardSelection');
                setSelectionStep('opponent');
                setOpponentCard(null);
              }}
              style={{
                padding: '8px 16px',
                backgroundColor: 'transparent',
                color: 'var(--foreground)',
                border: '2px solid var(--foreground)',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.9rem',
                minWidth: '80px',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              ← 戻る
            </button>
            <button
              onClick={resetGame}
              style={{
                padding: '8px 16px',
                backgroundColor: 'transparent',
                color: 'var(--foreground)',
                border: '2px solid var(--foreground)',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.9rem',
                minWidth: '80px',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              🏠 ホーム
            </button>
          </div>
          
        <div style={{
          textAlign: 'center',
          width: '100%',
          padding: isMobile ? '1.2rem' : '1.8rem',
          paddingBottom: isMobile ? '1.8rem' : '2.2rem',
          margin: '0',
          backgroundColor: gameResult.winner === 'player' ? '#e8f5e8' : '#ffeaea',
          borderRadius: isMobile ? '8px' : '12px',
          border: `3px solid ${gameResult.winner === 'player' ? '#4CAF50' : '#f44336'}`,
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          minHeight: isMobile ? '72vh' : '74vh'
        }}>
          <h2 style={{
            fontSize: isMobile ? '1.8rem' : '2.5rem',
            marginBottom: isMobile ? '0.3rem' : '0.5rem',
            color: gameResult.winner === 'player' ? '#4CAF50' : '#f44336'
          }}>
            {gameResult.winner === 'player' ? '🎉 勝利！' : '😢 敗北...'}
          </h2>
          
          <p style={{
            fontSize: isMobile ? '0.9rem' : '1rem',
            marginBottom: isMobile ? '0.3rem' : '0.5rem',
            color: '#666',
            fontWeight: 'bold'
          }}>
            🎯 バトルターン数: {gameResult.turnCount}ターン
          </p>

          <p style={{
            fontSize: isMobile ? '1rem' : '1.2rem',
            marginBottom: isMobile ? '0.8rem' : '1rem',
            color: '#333'
          }}>
            {gameResult.winner === 'player' 
              ? `${gameResult.playerCard.name}が${gameResult.opponentCard.name}に勝利しました！`
              : `${gameResult.playerCard.name}は${gameResult.opponentCard.name}に敗北しました...`
            }
          </p>

          {/* バトルログセクション */}
          <div style={{
            backgroundColor: '#f9f9f9',
            border: '1px solid #ddd',
            borderRadius: '8px',
            padding: isMobile ? '1rem' : '1.2rem',
            marginBottom: isMobile ? '1.8rem' : '2rem',
            overflowY: 'auto',
            textAlign: 'left',
            maxHeight: isMobile ? '35vh' : '40vh',
            minHeight: isMobile ? '250px' : '280px',
            flex: '1'
          }}>
            <h4 style={{ 
              margin: '0 0 1rem 0',
              color: '#333',
              fontWeight: 'bold',
              fontSize: isMobile ? '1rem' : '1.1rem',
              textAlign: 'center'
            }}>📜 バトルログ</h4>
            <div>
              {gameResult.battleLog.map((log, index) => {
                // 奥義や必殺技のログかどうかを判定
                const isUltimate = log.includes('🔥🔥🔥') && log.includes('奥義');
                const isSpecial = log.includes('💥💥') || log.includes('⚡⚡');
                
                // 背景色を決定
                let backgroundColor = 'transparent';
                let color = '#333';
                let fontWeight = 'normal';
                
                if (isUltimate) {
                  backgroundColor = '#fff3cd'; // 奥義は黄色い背景
                  color = '#856404';
                  fontWeight = 'bold';
                } else if (isSpecial) {
                  backgroundColor = '#f8d7da'; // 必殺技は薄い赤背景
                  color = '#721c24';
                  fontWeight = 'bold';
                }
                
                return (
                  <p key={index} style={{ 
                    margin: '0.25rem 0', 
                    fontSize: isMobile ? '0.8rem' : '0.9rem',
                    padding: '0.25rem 0.5rem',
                    borderRadius: '4px',
                    backgroundColor,
                    color,
                    fontWeight,
                    lineHeight: '1.4'
                  }}>
                    {log}
                  </p>
                );
              })}
            </div>
          </div>

          <div style={{
            display: 'flex',
            gap: isMobile ? '0.5rem' : '1rem',
            justifyContent: 'center',
            alignItems: 'center',
            flexDirection: isMobile ? 'column' : 'row',
            flexWrap: 'wrap',
            width: '100%',
            margin: '0 auto'
          }}>
            <button
              onClick={playAgain}
              style={{
                padding: isMobile ? '0.8rem 1.5rem' : '1rem 2rem',
                fontSize: isMobile ? '1rem' : '1.1rem',
                fontWeight: 'bold',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                width: isMobile ? 'calc(100% - 1rem)' : 'auto',
                maxWidth: isMobile ? '300px' : 'none'
              }}
            >
              もう一度戦う
            </button>
            
            <button
              onClick={shareToX}
              style={{
                padding: isMobile ? '0.8rem 1.5rem' : '1rem 2rem',
                fontSize: isMobile ? '1rem' : '1.1rem',
                fontWeight: 'bold',
                backgroundColor: '#1DA1F2',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'background-color 0.3s ease',
                width: isMobile ? 'calc(100% - 1rem)' : 'auto',
                maxWidth: isMobile ? '300px' : 'none'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#1991DB';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#1DA1F2';
              }}
            >
              🐦 結果をXに投稿
            </button>
          </div>
        </div>
        </div>
      </div>
    );
  }

  return null;
}
