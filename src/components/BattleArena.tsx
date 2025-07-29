'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { SakeCard, BattleState } from '@/types/sake';
import SakeCardComponent from '@/components/SakeCard';

interface BattleArenaProps {
  playerCard: SakeCard;
  opponentCard: SakeCard;
  onBattleEnd: (winner: 'player' | 'opponent', turnCount: number) => void;
  onBack: () => void;
}

export default function BattleArena({ 
  playerCard, 
  opponentCard, 
  onBattleEnd, 
  onBack 
}: BattleArenaProps) {
  const [battleState, setBattleState] = useState<BattleState>({
    playerCard,
    opponentCard,
    playerHp: playerCard.hp,
    opponentHp: opponentCard.hp,
    turn: playerCard.speed >= opponentCard.speed ? 'player' : 'opponent',
    battleLog: [`バトル開始！ ${playerCard.name} vs ${opponentCard.name}`],
    isGameOver: false
  });

  const [isAnimating, setIsAnimating] = useState(false);
  const [turnCount, setTurnCount] = useState(1);
  const battleLogRef = useRef<HTMLDivElement>(null);

  const calculateDamage = (attacker: SakeCard, defender: SakeCard): number => {
    const baseDamage = attacker.attack;
    const defense = defender.defense;
    const evasionChance = defender.evasion / 200; // 最大50%回避
    
    // 回避判定
    if (Math.random() < evasionChance) {
      return 0; // 回避
    }
    
    // ダメージ計算（防御力で軽減）
    const damage = Math.max(1, Math.round(baseDamage - (defense * 0.3)));
    return damage;
  };

  const getAttackSkillName = (card: SakeCard): string => {
    // フレーバーチャートの最も高い値に基づいて技名を決定
    const flavors = {
      華やか: card.flavorChart.f1,
      芳醇: card.flavorChart.f2,
      重厚: card.flavorChart.f3,
      穏やか: card.flavorChart.f4,
      ドライ: card.flavorChart.f5,
      軽快: card.flavorChart.f6
    };

    const maxFlavor = Object.entries(flavors).reduce((a, b) => 
      a[1] > b[1] ? a : b
    );

    const skillNames = {
      華やか: ['花吹雪斬り', '桜舞い連撃', '華麗なる一閃', '花嵐', '雅な舞踏剣'],
      芳醇: ['深淵の香撃', '芳香烈波', '馥郁たる重打', '香りの竜巻', '濃厚なる一撃'],
      重厚: ['大地砕き', '鉄壁崩し', '重厚な鉄槌', '山崩し', '堂々たる正拳'],
      穏やか: ['静寂の波動', '安らぎの風', '穏やかなる癒撃', '和みの拳', '心静める一撃'],
      ドライ: ['鋭利な切断', 'キレ味抜群斬り', '辛口の刃', '鋭角アタック', 'スパッと斬撃'],
      軽快: ['疾風迅雷', '軽やかステップ', '風のような連打', '軽快リズム打ち', 'スピード突き']
    };

    const flavorKey = maxFlavor[0] as keyof typeof skillNames;
    const skills = skillNames[flavorKey];
    return skills[Math.floor(Math.random() * skills.length)];
  };

  const opponentTurn = useCallback(() => {
    if (battleState.isGameOver || isAnimating) return;
    
    setIsAnimating(true);
    
    // 簡単なAI: HPが低い時は回復、そうでなければ攻撃
    const shouldHeal = battleState.opponentHp < opponentCard.hp * 0.3 && opponentCard.healing > 30;
    
    if (shouldHeal) {
      const healAmount = Math.round(opponentCard.healing * 0.5);
      setBattleState(prev => {
        const newOpponentHp = Math.min(opponentCard.hp, prev.opponentHp + healAmount);
        const actualHeal = newOpponentHp - prev.opponentHp;
        
        return {
          ...prev,
          opponentHp: newOpponentHp,
          turn: 'player',
          battleLog: [...prev.battleLog, `${opponentCard.name}が回復！ ${actualHeal}HP回復した！`]
        };
      });
      setTurnCount(prev => prev + 1);
    } else {
      const damage = calculateDamage(opponentCard, playerCard);
      const skillName = getAttackSkillName(opponentCard);
      setBattleState(prev => {
        const newPlayerHp = Math.max(0, prev.playerHp - damage);
        const logMessage = damage > 0 
          ? `${opponentCard.name}の${skillName}！ ${damage}ダメージ！`
          : `${opponentCard.name}の${skillName}！ ${playerCard.name}が回避した！`;
        
        return {
          ...prev,
          playerHp: newPlayerHp,
          turn: newPlayerHp > 0 ? 'player' : prev.turn,
          battleLog: [...prev.battleLog, logMessage]
        };
      });
      setTurnCount(prev => prev + 1);
    }
    
    setTimeout(() => setIsAnimating(false), 1000);
  }, [battleState, isAnimating, opponentCard, playerCard]);

  // オートバトル用のタイマー
  useEffect(() => {
    if (!battleState.isGameOver && battleState.turn === 'opponent' && !isAnimating) {
      const timer = setTimeout(() => {
        opponentTurn();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [battleState.turn, battleState.isGameOver, isAnimating, opponentTurn]);

  // ゲーム終了チェック
  useEffect(() => {
    if (battleState.playerHp <= 0 || battleState.opponentHp <= 0) {
      const winner = battleState.playerHp > 0 ? 'player' : 'opponent';
      setBattleState(prev => ({
        ...prev,
        isGameOver: true,
        winner,
        battleLog: [...prev.battleLog, `${winner === 'player' ? playerCard.name : opponentCard.name}の勝利！`]
      }));
      
      setTimeout(() => {
        onBattleEnd(winner, turnCount);
      }, 3000);
    }
  }, [battleState.playerHp, battleState.opponentHp]);

  // バトルログの自動スクロール
  useEffect(() => {
    if (battleLogRef.current) {
      battleLogRef.current.scrollTop = battleLogRef.current.scrollHeight;
    }
  }, [battleState.battleLog]);

  const playerAttack = () => {
    if (battleState.isGameOver || battleState.turn !== 'player' || isAnimating) return;
    
    setIsAnimating(true);
    const damage = calculateDamage(playerCard, opponentCard);
    const skillName = getAttackSkillName(playerCard);
    
    setBattleState(prev => {
      const newOpponentHp = Math.max(0, prev.opponentHp - damage);
      const logMessage = damage > 0 
        ? `${playerCard.name}の${skillName}！ ${damage}ダメージ！`
        : `${playerCard.name}の${skillName}！ ${opponentCard.name}が回避した！`;
      
      return {
        ...prev,
        opponentHp: newOpponentHp,
        turn: newOpponentHp > 0 ? 'opponent' : prev.turn,
        battleLog: [...prev.battleLog, logMessage]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 1000);
  };

  const playerHeal = () => {
    if (battleState.isGameOver || battleState.turn !== 'player' || isAnimating) return;
    
    setIsAnimating(true);
    const healAmount = Math.round(playerCard.healing * 0.5);
    
    setBattleState(prev => {
      const newPlayerHp = Math.min(playerCard.hp, prev.playerHp + healAmount);
      const actualHeal = newPlayerHp - prev.playerHp;
      
      return {
        ...prev,
        playerHp: newPlayerHp,
        turn: 'opponent',
        battleLog: [...prev.battleLog, `${playerCard.name}が回復！ ${actualHeal}HP回復した！`]
      };
    });
    
    setTurnCount(prev => prev + 1);
    setTimeout(() => setIsAnimating(false), 1000);
  };

  const getHpPercentage = (current: number, max: number) => {
    return Math.max(0, (current / max) * 100);
  };

  const getHpColor = (percentage: number) => {
    if (percentage > 60) return '#4CAF50';
    if (percentage > 30) return '#FF9800';
    return '#f44336';
  };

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
          ⚔️ 日本酒バトル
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

      {/* バトルフィールド */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 300px 1fr',
        gap: '2rem',
        alignItems: 'start',
        marginBottom: '2rem'
      }}>
        {/* プレイヤーカード */}
        <div style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: '1rem', color: '#4CAF50' }}>あなたの酒</h3>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{
              width: '100%',
              height: '20px',
              backgroundColor: '#e0e0e0',
              borderRadius: '10px',
              overflow: 'hidden',
              position: 'relative'
            }}>
              <div style={{
                width: `${getHpPercentage(battleState.playerHp, playerCard.hp)}%`,
                height: '100%',
                backgroundColor: getHpColor(getHpPercentage(battleState.playerHp, playerCard.hp)),
                transition: 'width 0.5s ease'
              }}></div>
            </div>
            <p style={{ margin: '0.5rem 0', fontWeight: 'bold' }}>
              HP: {battleState.playerHp} / {playerCard.hp}
            </p>
          </div>
          <SakeCardComponent card={playerCard} showStats={false} />
        </div>

        {/* 中央コントロール */}
        <div style={{ textAlign: 'center' }}>
          <div style={{
            padding: '1rem',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px',
            marginBottom: '1rem'
          }}>
            <h4 style={{ 
              margin: '0 0 0.5rem 0',
              color: '#333',
              fontWeight: 'bold',
              fontSize: '1.1rem'
            }}>
              {battleState.isGameOver 
                ? '🏆 バトル終了' 
                : battleState.turn === 'player' 
                  ? '🎯 あなたのターン' 
                  : '⏳ 相手のターン'
              }
            </h4>
            
            <p style={{
              margin: '0 0 1rem 0',
              color: '#666',
              fontSize: '0.9rem',
              fontWeight: 'bold'
            }}>
              ターン {turnCount}
            </p>
            
            {!battleState.isGameOver && battleState.turn === 'player' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <button
                  onClick={playerAttack}
                  disabled={isAnimating}
                  style={{
                    padding: '0.75rem 1rem',
                    backgroundColor: isAnimating ? '#ccc' : '#f44336',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: isAnimating ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    fontWeight: 'bold'
                  }}
                >
                  ⚔️ 攻撃
                </button>
                <button
                  onClick={playerHeal}
                  disabled={isAnimating}
                  style={{
                    padding: '0.75rem 1rem',
                    backgroundColor: isAnimating ? '#ccc' : '#4CAF50',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: isAnimating ? 'not-allowed' : 'pointer',
                    fontSize: '1rem',
                    fontWeight: 'bold'
                  }}
                >
                  💚 回復
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 相手カード */}
        <div style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: '1rem', color: '#f44336' }}>相手の酒</h3>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{
              width: '100%',
              height: '20px',
              backgroundColor: '#e0e0e0',
              borderRadius: '10px',
              overflow: 'hidden',
              position: 'relative'
            }}>
              <div style={{
                width: `${getHpPercentage(battleState.opponentHp, opponentCard.hp)}%`,
                height: '100%',
                backgroundColor: getHpColor(getHpPercentage(battleState.opponentHp, opponentCard.hp)),
                transition: 'width 0.5s ease'
              }}></div>
            </div>
            <p style={{ margin: '0.5rem 0', fontWeight: 'bold' }}>
              HP: {battleState.opponentHp} / {opponentCard.hp}
            </p>
          </div>
          <SakeCardComponent card={opponentCard} showStats={false} />
        </div>
      </div>

      {/* バトルログ */}
      <div 
        ref={battleLogRef}
        style={{
          backgroundColor: '#f9f9f9',
          border: '1px solid #ddd',
          borderRadius: '8px',
          padding: '1rem',
          maxHeight: '250px',
          overflowY: 'auto',
          scrollBehavior: 'smooth'
        }}
      >
        <h4 style={{ 
          margin: '0 0 1rem 0',
          color: '#333',
          fontWeight: 'bold',
          fontSize: '1.1rem',
          position: 'sticky',
          top: '0',
          backgroundColor: '#f9f9f9',
          paddingBottom: '0.5rem',
          borderBottom: '1px solid #ddd'
        }}>📜 バトルログ</h4>
        <div style={{ paddingTop: '0.5rem' }}>
          {battleState.battleLog.map((log, index) => (
            <p key={index} style={{ 
              margin: '0.25rem 0', 
              fontSize: '0.9rem',
              padding: '0.25rem 0.5rem',
              borderRadius: '4px',
              backgroundColor: index === battleState.battleLog.length - 1 ? '#e8f5e8' : 'transparent',
              color: index === battleState.battleLog.length - 1 ? '#2e7d32' : '#333',
              fontWeight: index === battleState.battleLog.length - 1 ? 'bold' : 'normal',
              transition: 'all 0.3s ease'
            }}>
              {log}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
