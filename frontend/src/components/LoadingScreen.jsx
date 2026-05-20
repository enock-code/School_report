import logo from '../assets/logo.png';
import './LoadingScreen.css';

const LoadingScreen = ({ message = 'Loading...' }) => {
  return (
    <div className="loading-screen">
      <div className="loading-content">
        <div className="loading-logo-container">
          <img
            src={logo}
            alt="Arco-Íris Berço da Cultura"
            className="loading-logo"
            onError={(e) => {
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
          <div className="loading-logo-fallback" style={{ display: 'none' }}>
            🎓
          </div>
        </div>
        <h1 className="loading-school-name">Arco-Íris</h1>
        <p className="loading-school-subtitle">"Berço da Cultura"</p>
        <div className="loading-spinner"></div>
        <p className="loading-message">{message}</p>
      </div>
    </div>
  );
};

export default LoadingScreen;
