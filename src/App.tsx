import { useEffect, useState } from 'react';
import {
  AmbianceMode,
  GalleryLook,
  NailDesignConfig,
  PageRoute,
  PerNailConfigs,
  SavedSignatureDesign,
  SkinToneId,
} from './types/naile';
import {
  DEFAULT_CONFIG,
  createUniformHand,
  formatHandSummary,
} from './data/naileData';
import { detectDefaultMobileMute, playCrystalClick, setCrystalSoundMuted } from './utils/crystalSound';
import { parseGiftFromUrl } from './utils/giftLink';
import {
  HeroVideoMeta,
  clearHeroVideo,
  loadHeroVideo,
  saveHeroVideo,
} from './utils/heroVideoStore';
import { OpeningExperience } from './components/OpeningExperience';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { GalleryPage } from './components/GalleryPage';
import { ConfiguratorSection } from './components/ConfiguratorSection';
import { AboutPage } from './components/AboutPage';
import { ContactPage } from './components/ContactPage';
import { GiftCardPage } from './components/GiftCardPage';
import { AdminMediaModal } from './components/AdminMediaModal';

export default function App() {
  const [initialGift] = useState(() => parseGiftFromUrl(window.location.search));
  const [showOpening, setShowOpening] = useState(() => !initialGift);
  const [currentPage, setCurrentPage] = useState<PageRoute>(() =>
    initialGift ? 'gift' : 'home'
  );
  const [perNailConfigs, setPerNailConfigs] = useState<PerNailConfigs>(() =>
    createUniformHand(initialGift ? initialGift.config : DEFAULT_CONFIG)
  );
  const [ambiance, setAmbiance] = useState<AmbianceMode>(() =>
    initialGift ? initialGift.ambiance : 'wedding'
  );
  const [skinTone, setSkinTone] = useState<SkinToneId>(() =>
    initialGift ? initialGift.skinTone : 'light'
  );
  const [giftTitle, setGiftTitle] = useState<string>(() =>
    initialGift ? initialGift.title : ''
  );
  const [giftMessage, setGiftMessage] = useState<string>(() =>
    initialGift ? initialGift.message : ''
  );
  const [isMuted, setIsMuted] = useState<boolean>(() => detectDefaultMobileMute());
  const [inspectedLook, setInspectedLook] = useState<GalleryLook | null>(null);
  const [attachedDesignSummary, setAttachedDesignSummary] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);
  const [heroVideoUrl, setHeroVideoUrl] = useState<string | null>(null);
  const [heroVideoMeta, setHeroVideoMeta] = useState<HeroVideoMeta | null>(null);

  // Session-only collection kept strictly in browser memory
  const [savedDesigns, setSavedDesigns] = useState<SavedSignatureDesign[]>([]);

  useEffect(() => {
    setCrystalSoundMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    let activeUrl: string | null = null;
    let cancelled = false;

    loadHeroVideo().then((loaded) => {
      if (cancelled) {
        if (loaded?.url) URL.revokeObjectURL(loaded.url);
        return;
      }
      if (loaded) {
        activeUrl = loaded.url;
        setHeroVideoUrl(loaded.url);
        setHeroVideoMeta(loaded.meta);
      }
    });

    return () => {
      cancelled = true;
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, []);

  const handleUploadHeroVideo = async (file: File) => {
    const meta = await saveHeroVideo(file);
    const nextUrl = URL.createObjectURL(file);
    setHeroVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setHeroVideoMeta(meta);
  };

  const handleClearHeroVideo = async () => {
    await clearHeroVideo();
    setHeroVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setHeroVideoMeta(null);
  };

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      setCrystalSoundMuted(next);
      if (!next) playCrystalClick();
      return next;
    });
  };

  const navigateTo = (page: PageRoute) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectLook = (look: GalleryLook) => {
    setInspectedLook(look);
    navigateTo('gallery');
  };

  const handleCustomizeLook = (look: GalleryLook) => {
    setPerNailConfigs(createUniformHand(look.presetConfig));
    navigateTo('signature');
  };

  const handleUpdateUniformConfig = (next: NailDesignConfig) => {
    setPerNailConfigs(createUniformHand(next));
  };

  const handleSaveDesign = (name: string) => {
    const newEntry: SavedSignatureDesign = {
      id: `sig-${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      config: {
        ...perNailConfigs.middle,
        details: [...perNailConfigs.middle.details],
      },
      perNailConfigs: JSON.parse(JSON.stringify(perNailConfigs)) as PerNailConfigs,
    };
    setSavedDesigns((prev) => [newEntry, ...prev]);
  };

  const handleLoadDesign = (design: SavedSignatureDesign) => {
    if (design.perNailConfigs) {
      setPerNailConfigs(JSON.parse(JSON.stringify(design.perNailConfigs)) as PerNailConfigs);
    } else {
      setPerNailConfigs(createUniformHand(design.config));
    }
  };

  const handleDeleteDesign = (id: string) => {
    setSavedDesigns((prev) => prev.filter((item) => item.id !== id));
  };

  const handleBookWithDesign = (summary: string) => {
    setAttachedDesignSummary(summary || formatHandSummary(perNailConfigs));
    navigateTo('contact');
  };

  const handleOfferLook = (lookTitle: string) => {
    if (lookTitle) {
      setGiftTitle(lookTitle);
    }
    navigateTo('gift');
  };

  return (
    <div className="min-h-screen flex flex-col surface-linen text-[#332522]">
      {showOpening && <OpeningExperience onEnter={() => setShowOpening(false)} />}

      <Header
        currentPage={currentPage}
        onNavigate={navigateTo}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            onNavigate={navigateTo}
            onInspectLook={handleInspectLook}
            perNailConfigs={perNailConfigs}
            onUpdateConfig={handleUpdateUniformConfig}
            ambiance={ambiance}
            onChangeAmbiance={setAmbiance}
            skinTone={skinTone}
            onChangeSkinTone={setSkinTone}
            heroVideoUrl={heroVideoUrl}
          />
        )}

        {currentPage === 'gallery' && (
          <GalleryPage
            initialLook={inspectedLook}
            onClearInitialLook={() => setInspectedLook(null)}
            onCustomizeLook={handleCustomizeLook}
          />
        )}

        {currentPage === 'signature' && (
          <ConfiguratorSection
            perNailConfigs={perNailConfigs}
            onChangePerNail={setPerNailConfigs}
            ambiance={ambiance}
            onChangeAmbiance={setAmbiance}
            skinTone={skinTone}
            onChangeSkinTone={setSkinTone}
            onReset={() => setPerNailConfigs(createUniformHand(DEFAULT_CONFIG))}
            savedDesigns={savedDesigns}
            onSaveDesign={handleSaveDesign}
            onLoadDesign={handleLoadDesign}
            onDeleteDesign={handleDeleteDesign}
            onBookWithDesign={handleBookWithDesign}
            onOfferLook={handleOfferLook}
          />
        )}

        {currentPage === 'gift' && (
          <GiftCardPage
            perNailConfigs={perNailConfigs}
            ambiance={ambiance}
            skinTone={skinTone}
            initialTitle={giftTitle}
            initialMessage={giftMessage}
            onChangeTitle={setGiftTitle}
            onChangeMessage={setGiftMessage}
            onBackToStudio={() => navigateTo('signature')}
          />
        )}

        {currentPage === 'about' && <AboutPage onNavigate={navigateTo} />}

        {currentPage === 'contact' && (
          <ContactPage
            attachedDesignSummary={attachedDesignSummary}
            savedDesigns={savedDesigns}
            onClearAttached={() => setAttachedDesignSummary('')}
          />
        )}
      </main>

      <Footer
        onNavigate={navigateTo}
        onReplayIntro={() => setShowOpening(true)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <AdminMediaModal
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        heroVideoUrl={heroVideoUrl}
        heroVideoMeta={heroVideoMeta}
        onUploadVideo={handleUploadHeroVideo}
        onClearVideo={handleClearHeroVideo}
      />
    </div>
  );
}
