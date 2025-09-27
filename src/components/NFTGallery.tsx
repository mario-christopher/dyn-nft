import { MINT_PRICE_STR, type NFT } from '../lib/nft';
import NFTCard from './NFTCard';
import './NFTGallery.css';

interface NFTGalleryProps {
  nfts: NFT[];
  isLoading: boolean;
  userAddress?: string;
}

export default function NFTGallery({ nfts, isLoading, userAddress }: NFTGalleryProps) {

  // In mock mode: combine dummy data with real NFTs
  // In real mode: only show real NFTs
  const displayNFTs = nfts;
  if (isLoading) {
    return (
      <div className="nft-gallery">
        <div className="gallery-header">
          <h2>🖼️ Your NFT Collection</h2>
          <button className="refresh-btn" disabled>
            <span className="spinner"></span>
            Loading...
          </button>
        </div>

        <div className="gallery-grid">
          {/* Loading skeletons */}
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="nft-card-skeleton">
              <div className="skeleton-image"></div>
              <div className="skeleton-content">
                <div className="skeleton-title"></div>
                <div className="skeleton-description"></div>
                <div className="skeleton-metadata"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="nft-gallery">
      {displayNFTs.length === 0 ? (
        <div className="empty-gallery">
          <div className="empty-icon">🎨</div>
          <h3>No NFTs Found</h3>
          <p>
            {userAddress
              ? "You haven't minted any NFTs yet. Create your first NFT using the button above!"
              : "Connect your wallet to view your NFT collection."
            }
          </p>
        </div>
      ) : (
        <div className="gallery-grid">
          {displayNFTs.map((nft) => (
            <NFTCard
              key={`${nft.tokenId}-${nft.owner}`}
              nft={nft}
              onClick={() => {
                // Optional: Open detailed view
                console.log('NFT clicked:', nft);
              }}
            />
          ))}
        </div>
      )}

      {displayNFTs.length > 0 && (
        <div className="gallery-footer">
          <p className="collection-info">
            🏆 You own {displayNFTs.length} unique NFT{displayNFTs.length !== 1 ? 's' : ''} from this collection
          </p>

          <div className="gallery-stats">
            <div className="stat-item">
              <span className="stat-label">Total Value:</span>
              <span className="stat-value">~{(displayNFTs.length * parseFloat(MINT_PRICE_STR)).toFixed(3)} ETH</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Avg. Mint Price:</span>
              <span className="stat-value">{MINT_PRICE_STR} ETH</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
