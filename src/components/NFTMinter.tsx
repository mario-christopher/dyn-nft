import { useState, useEffect } from 'react';
import { useDynamicContext, useIsLoggedIn } from "@dynamic-labs/sdk-react-core";
import { isEthereumWallet } from '@dynamic-labs/ethereum';
import { ethers } from 'ethers';
import { uploadImageToIPFS, uploadMetadataToIPFS } from '../lib/ipfs';
import type { NFTMetadata } from '../lib/ipfs';
import { mintNFT, getUserTokenIds, createNFTPlaceholders, fetchNFTMetadataWithRetry, getContractInfo, isContractDeployed, MINT_PRICE_STR, MAX_SUPPLY } from '../lib/nft';
import type { MintingStatus, NFT } from '../lib/nft';
import NFTMintForm from './NFTMintForm';
import NFTGallery from './NFTGallery';
import './NFTMinter.css';
import { useAccount, useChainId } from 'wagmi';

interface NFTMinterProps {
  isDarkMode: boolean;
}

export default function NFTMinter({ isDarkMode }: NFTMinterProps) {
  const isLoggedIn = useIsLoggedIn();
  const { sdkHasLoaded, primaryWallet, user } = useDynamicContext();
  const chainId = useChainId();
  const { address } = useAccount();

  // Minting state
  const [mintingStatus, setMintingStatus] = useState<MintingStatus>({ status: 'idle' });
  const [showMintPopup, setShowMintPopup] = useState(false);

  // NFT collection state
  const [contractDeployed, setContractDeployed] = useState(false);
  const [userNFTs, setUserNFTs] = useState<NFT[]>([]);
  const [isLoadingNFTs, setIsLoadingNFTs] = useState(false);

  // Contract info state
  const [contractInfo, setContractInfo] = useState({
    totalSupply: 0,
    maxSupply: MAX_SUPPLY,
    mintPrice: MINT_PRICE_STR
  });

  // Network info state
  const [networkInfo, setNetworkInfo] = useState<{
    name: string;
    blockExplorerUrl: string;
    contractAddress: string | null;
  }>({ name: 'Unknown Network', blockExplorerUrl: '', contractAddress: null });

  const userAddress = user?.verifiedCredentials?.[0]?.address || address;
  const isReady = sdkHasLoaded && isLoggedIn && primaryWallet && isEthereumWallet(primaryWallet);

  // Calculate display count for header
  const displayCount = userNFTs.length;

  // Update network info when chain changes
  useEffect(() => {
    if (chainId) {
      const newNetworkInfo = getNetworkInfo(chainId);
      setNetworkInfo(newNetworkInfo);
      console.log('Network changed to:', newNetworkInfo.name, 'Chain ID:', chainId);

      // Clear existing NFTs immediately for better UX
      setUserNFTs([]);
      setContractInfo({
        totalSupply: 0,
        maxSupply: MAX_SUPPLY,
        mintPrice: MINT_PRICE_STR
      });
    }
  }, [chainId]);

  // Get network information based on chain ID
  const getNetworkInfo = (chainId: number) => {
    const networks: Record<number, { name: string; blockExplorerUrl: string; envVar: string }> = {
      1: { name: 'Ethereum Mainnet', blockExplorerUrl: 'https://etherscan.io', envVar: 'VITE_MAINNET_CONTRACT_ADDRESS' },
      11155111: { name: 'Sepolia Testnet', blockExplorerUrl: 'https://sepolia.etherscan.io', envVar: 'VITE_CONTRACT_ADDRESS' },
      8453: { name: 'Base', blockExplorerUrl: 'https://basescan.org', envVar: 'VITE_BASE_CONTRACT_ADDRESS' },
      84532: { name: 'Base Sepolia', blockExplorerUrl: 'https://sepolia.basescan.org', envVar: 'VITE_BASE_SEPOLIA_CONTRACT_ADDRESS' },
      31337: { name: 'Hardhat Local', blockExplorerUrl: 'http://localhost:8545', envVar: 'VITE_LOCAL_CONTRACT_ADDRESS' },
    };

    const network = networks[chainId] || { name: `Chain ${chainId}`, blockExplorerUrl: '', envVar: 'VITE_CONTRACT_ADDRESS' };
    const contractAddress = import.meta.env[network.envVar] || import.meta.env.VITE_CONTRACT_ADDRESS || null;

    return {
      name: network.name,
      blockExplorerUrl: network.blockExplorerUrl,
      contractAddress
    };
  };

  // Load contract info on mount
  useEffect(() => {
    loadContractInfo();
  }, [isReady, primaryWallet, networkInfo.contractAddress, networkInfo.name]);

  const loadContractInfo = async () => {
    if (!isReady || !primaryWallet || !networkInfo.contractAddress) return;

    try {
      const provider = await primaryWallet.getPublicClient();
      if (!provider) {
        console.warn('No provider available');
        return;
      }
      const ethersProvider = new ethers.BrowserProvider(provider as any);
      const contractDeployed = await isContractDeployed(ethersProvider, networkInfo.contractAddress);
      setContractDeployed(contractDeployed);
      if (contractDeployed) {
        const info = await getContractInfo(ethersProvider, networkInfo.contractAddress);
        setContractInfo(info);
        console.log('Contract info updated for network:', networkInfo.name);
        loadUserNFTs();
      }
    } catch (error) {
      console.error('Error loading contract info:', error);
      // Reset to default values if loading fails
      setContractInfo({
        totalSupply: 0,
        maxSupply: MAX_SUPPLY,
        mintPrice: MINT_PRICE_STR
      });
    }
  };

  // Load user NFTs when wallet is connected
  useEffect(() => {
    if (isReady && userAddress && networkInfo.contractAddress) {
      loadUserNFTs();
    }
  }, [isReady, userAddress, networkInfo.contractAddress]);

  const loadUserNFTs = async () => {
    if (!isReady || !userAddress || !primaryWallet || !networkInfo.contractAddress) return;

    setIsLoadingNFTs(true);
    try {
      const provider = await primaryWallet.getPublicClient();
      if (!provider) {
        console.warn('No provider available for loading NFTs');
        return;
      }
      const ethersProvider = new ethers.BrowserProvider(provider as any);
      const contractDeployed = await isContractDeployed(ethersProvider, networkInfo.contractAddress);
      setContractDeployed(contractDeployed);
      if (contractDeployed) {
        // Step 1: Get token IDs first
        console.log('Fetching token IDs...');
        const tokenIds = await getUserTokenIds(userAddress, ethersProvider, networkInfo.contractAddress);
        console.log(`Found ${tokenIds.length} tokens`);

        // Step 2: Create placeholder NFTs with basic info
        const placeholderNFTs = await createNFTPlaceholders(tokenIds, userAddress, ethersProvider, networkInfo.contractAddress);
        setUserNFTs(placeholderNFTs);

        // Step 3: Load metadata for each NFT progressively
        loadNFTMetadataProgressively(placeholderNFTs);
      }
      setIsLoadingNFTs(false);
    } catch (error) {
      console.error('Error loading user NFTs:', error);
      setUserNFTs([]); // Reset to empty array on error
      setIsLoadingNFTs(false);
    }
  };

  const loadNFTMetadataProgressively = async (nfts: NFT[]) => {
    for (let i = 0; i < nfts.length; i++) {
      const nft = nfts[i];
      if (!nft.tokenURI || nft.loadingError) continue;

      try {
        console.log(`Loading metadata for NFT #${nft.tokenId}...`);
        const metadata = await fetchNFTMetadataWithRetry(nft.tokenURI, 3, 5000);

        // Update the specific NFT with loaded metadata
        setUserNFTs(currentNFTs =>
          currentNFTs.map(currentNFT =>
            currentNFT.tokenId === nft.tokenId
              ? {
                ...currentNFT,
                name: metadata.name,
                description: metadata.description,
                image: metadata.image,
                attributes: metadata.attributes,
                isLoading: false,
                loadingError: undefined,
                retryCount: 0
              }
              : currentNFT
          )
        );

        console.log(`Successfully loaded metadata for NFT #${nft.tokenId}`);

      } catch (error) {
        console.error(`Failed to load metadata for NFT #${nft.tokenId}:`, error);

        // Update NFT with error state
        setUserNFTs(currentNFTs =>
          currentNFTs.map(currentNFT =>
            currentNFT.tokenId === nft.tokenId
              ? {
                ...currentNFT,
                isLoading: false,
                loadingError: (error as Error).message,
                retryCount: (currentNFT.retryCount || 0) + 1
              }
              : currentNFT
          )
        );
      }

      // Small delay between requests to avoid overwhelming IPFS
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    console.log('Finished loading metadata for all NFTs');
  };

  const handleMint = async (name: string, description: string, image: File, customTraits: {
    isRare: boolean;
    isAnimated: boolean;
    isLimitedEdition: boolean;
  }) => {

    if (!isReady || !primaryWallet) {
      setMintingStatus({
        status: 'error',
        message: 'Wallet not connected or not ready'
      });
      return;
    }

    try {
      setMintingStatus({
        status: 'uploading',
        message: 'Uploading image and metadata to IPFS...'
      });

      let metadata: NFTMetadata;
      let metadataURI: string = "";

      try {
        // Try to upload to IPFS
        const imageURI = await uploadImageToIPFS(image);
        metadata = {
          name,
          description,
          image: imageURI,
          attributes: [
            {
              trait_type: "Rare",
              value: customTraits.isRare ? "Yes" : "No"
            },
            {
              trait_type: "Animated",
              value: customTraits.isAnimated ? "Yes" : "No"
            },
            {
              trait_type: "Limited Edition",
              value: customTraits.isLimitedEdition ? "Yes" : "No"
            }
          ]
        };
        metadataURI = await uploadMetadataToIPFS(metadata);
      } catch (ipfsError) {
        console.warn('IPFS upload failed.', ipfsError);
      }

      setMintingStatus({
        status: 'minting',
        message: 'Minting your NFT on the blockchain...'
      });

      const walletClient = await primaryWallet.getWalletClient();
      if (!walletClient) {
        throw new Error('Unable to get wallet client');
      }
      const browserProvider = new ethers.BrowserProvider(walletClient as any);
      const signer = await browserProvider.getSigner();

      const result = await mintNFT(metadataURI, signer, networkInfo.contractAddress || undefined);

      setMintingStatus({
        status: 'success',
        message: `🎉 NFT minted successfully! Token ID: ${result.tokenId || 'Pending'}`,
        txHash: result.txHash
      });

      // Auto-dismiss popup after successful mint
      setTimeout(() => {
        setShowMintPopup(false);
        setMintingStatus({ status: 'idle' });
      }, 1000);

      // Refresh contract info and user NFTs
      setTimeout(() => {
        loadUserNFTs();
        // Reload contract info to update supply
        const loadInfo = async () => {
          try {
            if (!primaryWallet || !networkInfo.contractAddress) return;
            const provider = await primaryWallet.getPublicClient();
            if (!provider) return;
            const ethersProvider = new ethers.BrowserProvider(provider as any);
            const contractDeployed = await isContractDeployed(ethersProvider, networkInfo.contractAddress);
            setContractDeployed(contractDeployed);
            if (contractDeployed) {
              const info = await getContractInfo(ethersProvider, networkInfo.contractAddress);
              setContractInfo(info);
            }
          } catch (error) {
            console.error('Error reloading contract info:', error);
          }
        };
        loadInfo();
      }, 3000); // Wait a bit for blockchain confirmation

    } catch (error: any) {
      console.error('Minting error:', error);
      setMintingStatus({
        status: 'error',
        message: error.message || 'Failed to mint NFT'
      });
    }
  };

  const clearMintingStatus = () => {
    setMintingStatus({ status: 'idle' });
  };

  const openMintPopup = () => {
    setShowMintPopup(true);
  };

  const closeMintPopup = () => {
    setShowMintPopup(false);
    setMintingStatus({ status: 'idle' }); // Reset minting status when closing
  };

  if (!sdkHasLoaded) {
    return (
      <div className="nft-minter loading">
        <div className="loading-spinner"></div>
        <p>Loading Dynamic SDK...</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="nft-minter not-connected">
        <div className="connect-prompt">
          <div className="connect-icon">🔐</div>
          <h2>Login or Signup</h2>
          <p>Login or Signup to start minting NFTs and view your collection.</p>
        </div>
      </div>
    );
  }

  if (!primaryWallet || !isEthereumWallet(primaryWallet)) {
    return (
      <div className="nft-minter wrong-wallet">
        <div className="error-prompt">
          <div className="error-icon">⚠️</div>
          <h2>Ethereum Wallet Required</h2>
          <p>Please connect an Ethereum wallet to mint NFTs.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="nft-minter" data-theme={isDarkMode ? 'dark' : 'light'}>
      <div className="minter-container">
        {/* Main Gallery Section */}
        <section className="main-gallery-section">
          <div className="gallery-header-actions">
            <div className="gallery-title-section">
              <h2>🖼️ Your NFT Collection</h2>
              <span className="nft-count">
                {displayCount} NFT{displayCount !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="gallery-actions">
              <button className="refresh-btn"
                onClick={loadUserNFTs}
                disabled={!contractDeployed}>
                🔄 Refresh
              </button>
              {isLoggedIn && (
                <button
                  className="mint-nft-btn"
                  onClick={openMintPopup}
                  disabled={!contractDeployed}
                >
                  ✨ Create your NFT
                </button>
              )}
            </div>
          </div>

          <NFTGallery
            nfts={userNFTs}
            isLoading={isLoadingNFTs}
            userAddress={userAddress}
          />
        </section>

        {/* Contract Info Section */}
        <section className="contract-info">
          <div className="info-card">
            <h3>📋 Collection Info</h3>
            {!contractDeployed ? (
              <div className="setup-notice">
                <p>⚠️ DynNFT contract not deployed on {networkInfo.name}</p>
              </div>
            ) : (
              <div className="info-grid">
                <div className="info-item">
                  <span className="info-label">Contract:</span>
                  <span className="info-value">
                    {networkInfo.blockExplorerUrl ? (
                      <a
                        href={`${networkInfo.blockExplorerUrl}/address/${networkInfo.contractAddress}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="contract-link"
                      >
                        {networkInfo.contractAddress?.slice(0, 6)}...
                        {networkInfo.contractAddress?.slice(-4)}
                      </a>
                    ) : (
                      <span>
                        {networkInfo.contractAddress?.slice(0, 6)}...
                        {networkInfo.contractAddress?.slice(-4)}
                      </span>
                    )}
                  </span>
                </div>
                <div className="info-item">
                  <span className="info-label">Network:</span>
                  <span className="info-value">{networkInfo.name}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Total Supply:</span>
                  <span className="info-value">{contractInfo.totalSupply} / {contractInfo.maxSupply}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Mint Price:</span>
                  <span className="info-value">{contractInfo.mintPrice} ETH</span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Mint NFT Popup */}
      {showMintPopup && (
        <div className="mint-popup-overlay" onClick={closeMintPopup}>
          <div className="mint-popup-content" onClick={(e) => e.stopPropagation()}>
            <div className="popup-header">
              <h2>🎨 Mint Your NFT</h2>
              <button className="close-btn" onClick={closeMintPopup}>
                ✕
              </button>
            </div>

            <div className="popup-body">
              <NFTMintForm
                onMint={handleMint}
                mintingStatus={mintingStatus}
                contractInfo={contractInfo}
              />

              {mintingStatus.status !== 'idle' && (
                <div className="mint-actions">
                  <button
                    onClick={clearMintingStatus}
                    className="btn btn-secondary"
                  >
                    Clear Status
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
