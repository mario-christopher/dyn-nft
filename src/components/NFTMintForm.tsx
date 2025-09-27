import { useState, useRef } from 'react';
import type { MintingStatus } from '../lib/nft';
import './NFTMintForm.css';

interface NFTMintFormProps {
  onMint: (name: string, description: string, image: File, customTraits: {
    isRare: boolean;
    isAnimated: boolean;
    isLimitedEdition: boolean;
  }) => Promise<void>;
  mintingStatus: MintingStatus;
  contractInfo: {
    totalSupply: number;
    maxSupply: number;
    mintPrice: string;
  };
}

export default function NFTMintForm({ onMint, mintingStatus, contractInfo }: NFTMintFormProps) {
  const [nftName, setNftName] = useState('');
  const [nftDescription, setNftDescription] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Custom traits state
  const [isRare, setIsRare] = useState(false);
  const [isAnimated, setIsAnimated] = useState(false);
  const [isLimitedEdition, setIsLimitedEdition] = useState(false);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!nftName.trim() || !nftDescription.trim() || !selectedImage) {
      alert('Please fill in all fields and select an image');
      return;
    }

    if (!hasContractAddress && !isMockMode) {
      alert('System is not yet configured. The NFT contract is not deployed.');
      return;
    }

    await onMint(nftName.trim(), nftDescription.trim(), selectedImage, {
      isRare,
      isAnimated,
      isLimitedEdition
    });
  };

  const clearForm = () => {
    setNftName('');
    setNftDescription('');
    setSelectedImage(null);
    setImagePreview(null);
    setIsRare(false);
    setIsAnimated(false);
    setIsLimitedEdition(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isLoading = mintingStatus.status === 'uploading' || mintingStatus.status === 'minting';
  const hasContractAddress = !!import.meta.env.VITE_CONTRACT_ADDRESS;
  const isMockMode = import.meta.env.VITE_MOCK_ENV === 'true';
  const canMint = nftName.trim() && nftDescription.trim() && selectedImage && !isLoading;

  return (
    <div className="nft-mint-form">

      <form onSubmit={handleSubmit} className="mint-form">
        <div className="form-group">
          <label htmlFor="nft-name">NFT Name *</label>
          <input
            id="nft-name"
            type="text"
            value={nftName}
            onChange={(e) => setNftName(e.target.value)}
            placeholder="Enter a unique name for your NFT"
            maxLength={50}
            disabled={isLoading}
            required
          />
          <small>{nftName.length}/50 characters</small>
        </div>

        <div className="form-group">
          <label htmlFor="nft-description">Description *</label>
          <textarea
            id="nft-description"
            value={nftDescription}
            onChange={(e) => setNftDescription(e.target.value)}
            placeholder="Describe your NFT..."
            maxLength={200}
            rows={4}
            disabled={isLoading}
            required
          />
          <small>{nftDescription.length}/200 characters</small>
        </div>

        <div className="form-group">
          <label htmlFor="nft-image">Image *</label>
          <div className="image-upload-area">
            <input
              ref={fileInputRef}
              id="nft-image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              disabled={isLoading}
              style={{ display: 'none' }}
            />
            
            {imagePreview ? (
              <div className="image-preview">
                <img src={imagePreview} alt="NFT Preview" />
                <div className="image-overlay">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                    className="change-image-btn"
                  >
                    Change Image
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="upload-placeholder"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="upload-icon">📷</div>
                <p>Click to upload image</p>
                <small>PNG, JPG, GIF up to 10MB</small>
              </div>
            )}
          </div>
        </div>

        <div className="form-group">
          <label>Custom Traits</label>
          <div className="traits-section">
            <div className="trait-checkbox">
              <input
                type="checkbox"
                id="trait-rare"
                checked={isRare}
                onChange={(e) => setIsRare(e.target.checked)}
                disabled={isLoading}
              />
              <label htmlFor="trait-rare" className="checkbox-label">
                <span className="trait-icon">💎</span>
                Rare
              </label>
            </div>
            
            <div className="trait-checkbox">
              <input
                type="checkbox"
                id="trait-animated"
                checked={isAnimated}
                onChange={(e) => setIsAnimated(e.target.checked)}
                disabled={isLoading}
              />
              <label htmlFor="trait-animated" className="checkbox-label">
                <span className="trait-icon">🎬</span>
                Animated
              </label>
            </div>
            
            <div className="trait-checkbox">
              <input
                type="checkbox"
                id="trait-limited"
                checked={isLimitedEdition}
                onChange={(e) => setIsLimitedEdition(e.target.checked)}
                disabled={isLoading}
              />
              <label htmlFor="trait-limited" className="checkbox-label">
                <span className="trait-icon">🏆</span>
                Limited Edition
              </label>
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            onClick={clearForm}
            disabled={isLoading}
            className="btn btn-secondary"
          >
            Clear
          </button>
          <div className="mint-price">
            💰 {contractInfo.mintPrice} ETH per mint
          </div>
          <button
            type="submit"
            disabled={!canMint}
            className="btn btn-primary mint-button"
          >
            {isLoading ? (
              <>
                <span className="spinner"></span>
                {mintingStatus.status === 'uploading' ? 'Uploading...' : 'Minting...'}
              </>
            ) : (
              <>Mint NFT</>
            )}
          </button>
        </div>
      </form>

      {mintingStatus.message && (
        <div className={`status-message ${mintingStatus.status}`}>
          {mintingStatus.status === 'success' && '✅ '}
          {mintingStatus.status === 'error' && '❌ '}
          {mintingStatus.message}
          {mintingStatus.txHash && (
            <div className="tx-link">
              <a 
                href={`https://sepolia.etherscan.io/tx/${mintingStatus.txHash}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View Transaction 🔗
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
