
import { DynamicWidget } from "@dynamic-labs/sdk-react-core";
import { useDarkMode } from './lib/useDarkMode';
import NFTMinter from './components/NFTMinter';
import ThemeToggle from './components/ThemeToggle';
import "./App.css";

function App() {
  const { isDarkMode, toggleDarkMode } = useDarkMode();

  return (
    <div className={`container ${isDarkMode ? 'dark' : 'light'}`}>
      <div className="header">
        <div className="header-left">
          <div className="logo-container">
            <div className="generic-logo">🎨</div>
            <h1 className="app-title">Dyn-NFT</h1>
          </div>
        </div>
        <div className="header-right">
          <ThemeToggle
            isDarkMode={isDarkMode}
            onToggle={toggleDarkMode}
          />
          <div className="wallet-widget">
            <DynamicWidget />
          </div>
        </div>
      </div>

      <div className="main-content">
        <NFTMinter isDarkMode={isDarkMode} />
      </div>

      <div className="footer">
        <div className="footer-text">🎨 NFT Minting DApp powered by Dynamic Labs</div>
        <img
          className="footer-image"
          src={isDarkMode ? "/image-dark.png" : "/image-light.png"}
          alt="dynamic"
        />
      </div>
    </div>
  );
}

export default App;