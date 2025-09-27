import { useState } from 'react';
import type { NFT } from '../lib/nft';
import './NFTCard.css';

interface NFTCardProps {
  nft: NFT;
  onClick?: () => void;
}

export default function NFTCard({ nft, onClick }: NFTCardProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const handleImageLoad = () => {
    setImageLoaded(true);
  };

  const handleImageError = () => {
    setImageError(true);
    setImageLoaded(true);
  };

  // Check if NFT metadata is still loading
  const isMetadataLoading = nft.isLoading;
  const hasLoadingError = nft.loadingError;
  const hasImage = nft.image && nft.image.length > 0;

  const truncateAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <div className="nft-card" onClick={onClick}>
      <div className="nft-image-container">
        {isMetadataLoading ? (
          <div className="metadata-loading">
            <div className="loading-spinner"></div>
            <p>Loading metadata...</p>
          </div>
        ) : hasLoadingError ? (
          <div className="image-placeholder">
            <div className="placeholder-icon">⚠️</div>
            <p>Metadata failed to load</p>
            <small>{hasLoadingError}</small>
          </div>
        ) : !hasImage ? (
          <div className="image-placeholder">
            <div className="placeholder-icon">🖼️</div>
            <p>No image available</p>
          </div>
        ) : (
          <>
            {!imageLoaded && !imageError && (
              <div className="image-skeleton">
                <div className="skeleton-animation"></div>
              </div>
            )}

            {imageError ? (
              <div className="image-placeholder">
                <div className="placeholder-icon">🖼️</div>
                <p>Image not available</p>
              </div>
            ) : (
              <img
                src={nft.image}
                alt={nft.name}
                className={`nft-image ${imageLoaded ? 'loaded' : ''}`}
                onLoad={handleImageLoad}
                onError={handleImageError}
              />
            )}
          </>
        )}

        <div className="nft-overlay">
          <span className="token-id">#{nft.tokenId}</span>
          {isMetadataLoading && <span className="loading-badge">Loading...</span>}
        </div>
      </div>

      <div className="nft-details">
        <h3 className="nft-name" title={nft.name}>
          {isMetadataLoading ? (
            <span className="loading-text">Loading name...</span>
          ) : (
            nft.name
          )}
        </h3>

        <p className="nft-description" title={nft.description}>
          {isMetadataLoading ? (
            <span className="loading-text">Loading description...</span>
          ) : hasLoadingError ? (
            <span className="error-text">Failed to load metadata</span>
          ) : (
            nft.description
          )}
        </p>

        <div className="nft-metadata">
          <div className="owner-info">
            <span className="label">Owner:</span>
            <span className="owner-address" title={nft.owner}>
              {truncateAddress(nft.owner)}
            </span>
          </div>

          {isMetadataLoading ? (
            <div className="attributes-loading">
              <span className="label">Traits:</span>
              <span className="loading-text">Loading attributes...</span>
            </div>
          ) : nft.attributes && nft.attributes.length > 0 && (
            <div className="nft-attributes">
              <div className="attributes-header">
                <span className="label">Traits:</span>
              </div>
              <div className="attributes-list">
                {nft.attributes.slice(0, 3).map((attr, index) => (
                  <div key={index} className="attribute">
                    <span className="trait-type">{attr.trait_type}:</span>
                    <span className="trait-value">{attr.value}</span>
                  </div>
                ))}
                {nft.attributes.length > 3 && (
                  <div className="more-attributes">
                    +{nft.attributes.length - 3} more
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="nft-actions">
        <button
          className="view-metadata-btn"
          onClick={(e) => {
            e.stopPropagation();
            if (nft.tokenURI) {
              window.open(nft.tokenURI, '_blank');
            }
          }}
          disabled={isMetadataLoading || !nft.tokenURI}
          title={isMetadataLoading ? "Loading metadata..." : "View metadata on IPFS"}
        >
          📄 Metadata
        </button>

        <button
          className="view-etherscan-btn"
          onClick={(e) => {
            e.stopPropagation();
            const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS || 'dummy-contract';
            window.open(`https://sepolia.etherscan.io/token/${contractAddress}?a=${nft.tokenId}`, '_blank');
          }}
          title="View on Etherscan"
        >
          🔍 Etherscan
        </button>
      </div>
    </div>
  );
}
