'use client';

import { SakeCard } from '@/types/sake';

interface SakeCardComponentProps {
  card: SakeCard;
  isSelected?: boolean;
  onClick?: () => void;
  showStats?: boolean;
  onBreweryClick?: (brewery: string) => void;
}

export default function SakeCardComponent({ 
  card, 
  isSelected = false, 
  onClick, 
  showStats = true,
  onBreweryClick
}: SakeCardComponentProps) {
  const cardStyle: React.CSSProperties = {
    border: `2px solid ${isSelected ? '#4CAF50' : '#ddd'}`,
    borderRadius: '12px',
    padding: '1rem',
    backgroundColor: isSelected ? '#f0f8ff' : 'white',
    cursor: onClick ? 'pointer' : 'default',
    transition: 'all 0.3s ease',
    boxShadow: isSelected 
      ? '0 4px 12px rgba(76, 175, 80, 0.3)' 
      : '0 2px 8px rgba(0, 0, 0, 0.1)',
    transform: isSelected ? 'translateY(-2px)' : 'none',
    minWidth: '280px',
    maxWidth: '320px'
  };

  const statStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '1fr 70px 30px',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.25rem 0',
    fontSize: '0.9rem',
    color: '#333'
  };

  const statBarStyle = (value: number): React.CSSProperties => ({
    width: '100%',
    height: '6px',
    backgroundColor: '#e0e0e0',
    borderRadius: '3px',
    overflow: 'hidden',
    position: 'relative'
  });

  const statFillStyle = (value: number): React.CSSProperties => ({
    width: `${Math.min(value, 100)}%`,
    height: '100%',
    backgroundColor: value > 70 ? '#4CAF50' : value > 40 ? '#FF9800' : '#f44336',
    transition: 'width 0.3s ease'
  });

  return (
    <div style={cardStyle} onClick={onClick}>
      {/* ヘッダー */}
      <div style={{ marginBottom: '1rem' }}>
        <h3 style={{ 
          fontSize: '1.2rem', 
          fontWeight: 'bold', 
          margin: '0 0 0.5rem 0',
          color: '#333'
        }}>
          {card.name}
        </h3>
        
        <div style={{ fontSize: '0.85rem', color: '#444' }}>
          {card.brewery && (
            <div>
              {onBreweryClick ? (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    onBreweryClick(card.brewery!);
                  }}
                  style={{
                    cursor: 'pointer',
                    color: '#2196F3',
                    textDecoration: 'none',
                    borderBottom: '1px dotted #2196F3'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                  onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                >
                  {card.brewery}
                </span>
              ) : (
                card.brewery
              )}
            </div>
          )}
          {card.area && (
            <div>{card.area}</div>
          )}
          {card.rank && (
            <div style={{ color: '#4CAF50', fontWeight: 'bold' }}>
              ランキング: {card.rank}位
            </div>
          )}
        </div>
      </div>

      {/* フレーバータグ */}
      {card.tags.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <div style={{ 
            display: 'flex', 
            flexWrap: 'wrap', 
            gap: '0.25rem' 
          }}>
            {card.tags.slice(0, 4).map((tag, index) => (
              <span
                key={index}
                style={{
                  fontSize: '0.7rem',
                  backgroundColor: '#e3f2fd',
                  color: '#1976d2',
                  padding: '0.2rem 0.4rem',
                  borderRadius: '4px',
                  border: '1px solid #bbdefb'
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* バトルステータス */}
      {showStats && (
        <div style={{ borderTop: '1px solid #eee', paddingTop: '1rem' }}>
          <h4 style={{ 
            fontSize: '0.9rem', 
            fontWeight: 'bold', 
            marginBottom: '0.5rem',
            color: '#333'
          }}>
            バトルステータス
          </h4>
          
          <div style={statStyle}>
            <span style={{ color: '#333', fontWeight: '500' }}>🌸 華やか (攻撃)</span>
            <div style={statBarStyle(card.attack)}>
              <div style={statFillStyle(card.attack)}></div>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#555' }}>{card.attack}</span>
          </div>
          
          <div style={statStyle}>
            <span style={{ color: '#333', fontWeight: '500' }}>🍯 芳醇 (バランス)</span>
            <div style={statBarStyle(card.defense)}>
              <div style={statFillStyle(card.defense)}></div>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#555' }}>{card.defense}</span>
          </div>
          
          <div style={statStyle}>
            <span style={{ color: '#333', fontWeight: '500' }}>⛰️ 重厚 (防御)</span>
            <div style={statBarStyle(card.hp)}>
              <div style={statFillStyle(card.hp)}></div>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#555' }}>{card.hp}</span>
          </div>
          
          <div style={statStyle}>
            <span style={{ color: '#333', fontWeight: '500' }}>🌊 穏やか (回復)</span>
            <div style={statBarStyle(card.healing)}>
              <div style={statFillStyle(card.healing)}></div>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#555' }}>{card.healing}</span>
          </div>
          
          <div style={statStyle}>
            <span style={{ color: '#333', fontWeight: '500' }}>💨 ドライ (技巧)</span>
            <div style={statBarStyle(card.speed)}>
              <div style={statFillStyle(card.speed)}></div>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#555' }}>{card.speed}</span>
          </div>
          
          <div style={statStyle}>
            <span style={{ color: '#333', fontWeight: '500' }}>🦋 軽快 (スピード)</span>
            <div style={statBarStyle(card.evasion)}>
              <div style={statFillStyle(card.evasion)}></div>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#555' }}>{card.evasion}</span>
          </div>
        </div>
      )}
    </div>
  );
}
