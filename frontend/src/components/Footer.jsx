import { GraduationCap, Phone, MapPin } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const Footer = () => {
  const { t } = useLanguage();
  
  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-brand">
          <GraduationCap size={24} color="var(--primary)" />
          <span className="footer-brand-name">{t('footerBrand')}</span>
        </div>
        
        <div className="footer-contact">
          <Phone size={16} />
          <span>{t('contact')}: 921364534 / 921363632</span>
        </div>
        
        <div className="footer-location">
          <MapPin size={16} />
          <span>{t('location')}: {t('locationText')}</span>
        </div>
        
        <div className="footer-advice">
          <p>{t('advice')}</p>
        </div>
        
        <div className="footer-copyright">
          <p>&copy; 2026 {t('footerBrand')}. {t('copyright')}</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;