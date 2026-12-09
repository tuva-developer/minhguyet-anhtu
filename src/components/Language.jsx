import { createContext, useContext, useEffect, useState } from 'react';
import { story } from '../data/story';
import { englishStory } from '../data/story.en';
import { uiByLanguage } from '../data/ui';

const storageKey = 'wedding-language';
const englishPath = '/en';
const LanguageContext = createContext(null);
const languages = [
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'en', label: 'English' },
];

export function LanguageProvider({ children, groom, bride }) {
  const [language, setLanguage] = useState(() => {
    if (location.pathname === englishPath || location.pathname === `${englishPath}/`) return 'en';
    try { return localStorage.getItem(storageKey) === 'en' ? 'en' : 'vi'; }
    catch { return 'vi'; }
  });
  const ui = uiByLanguage[language];
  function changeLanguage(nextLanguage) {
    const path = nextLanguage === 'en' ? englishPath : '/';
    if (path !== location.pathname) {
      history.replaceState(history.state, '', path + location.search + location.hash);
    }
    setLanguage(nextLanguage);
  }
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = `${groom} ♥ ${bride} — ${ui.title}`;
    try { localStorage.setItem(storageKey, language); } catch { /* The current selection still works. */ }
  }, [language, groom, bride, ui.title]);
  return <LanguageContext.Provider value={{ language, changeLanguage, story: language === 'en' ? englishStory : story, ui }}>
    {children}
  </LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);

export function LanguageSwitch() {
  const { language, changeLanguage, ui } = useLanguage();
  return <div className="language-switch" role="group" aria-label={ui.language}>
    {languages.map(({ code, label }) => <button
      key={code}
      type="button"
      lang={code}
      aria-label={label}
      aria-pressed={language === code}
      onClick={() => changeLanguage(code)}
    >{code.toUpperCase()}</button>)}
  </div>;
}
