import { useState, useCallback, useMemo } from "react";
import {
  Plane,
  Compass,
  BookOpen,
  MapPin,
  Calendar,
  Wallet,
  Sparkles,
  Loader2,
  ChevronRight,
  Clock,
  Bus,
  Train,
  Car,
  Globe,
  Heart,
  Star,
  AlertCircle,
  Search,
  Coffee,
  Utensils,
  Camera,
  Landmark,
  TreePine,
  Waves,
  Music,
  ShoppingBag,
  Moon,
  Sun,
  Check,
  X,
  Info,
  ArrowRight,
  Lightbulb,
  Users,
  Shield,
  MessageCircle,
} from "lucide-react";

// ============================================================================
// LAYER 1: CONSTANTS & CONFIGURATION
// ============================================================================

const API_KEY = import.meta.env.VITE_GROQ_API_KEY || "";

const FEATURED_CITIES = [
  { name: "Tokyo", country: "Japan", vibe: "Futuristic meets Traditional", image: "🗼" },
  { name: "Paris", country: "France", vibe: "Romantic & Artistic", image: "🗼" },
  { name: "New York", country: "USA", vibe: "Urban Energy", image: "🗽" },
  { name: "Bali", country: "Indonesia", vibe: "Tropical Paradise", image: "🌴" },
  { name: "Dubai", country: "UAE", vibe: "Luxury & Innovation", image: "🏙️" },
  { name: "Rome", country: "Italy", vibe: "Ancient History", image: "🏛️" },
];

const INTERESTS = [
  { id: "culture", label: "Culture & History", icon: Landmark },
  { id: "nature", label: "Nature & Outdoors", icon: TreePine },
  { id: "food", label: "Food & Cuisine", icon: Utensils },
  { id: "adventure", label: "Adventure", icon: Compass },
  { id: "relaxation", label: "Relaxation", icon: Waves },
  { id: "nightlife", label: "Nightlife", icon: Music },
  { id: "shopping", label: "Shopping", icon: ShoppingBag },
  { id: "photography", label: "Photography", icon: Camera },
];

const BUDGET_OPTIONS = [
  { id: "budget", label: "Budget", description: "$50-100/day", icon: "💰" },
  { id: "mid-range", label: "Mid-Range", description: "$100-250/day", icon: "💵" },
  { id: "luxury", label: "Luxury", description: "$250+/day", icon: "💎" },
];

const HANDBOOK_CONTENT = [
  {
    category: "Cultural Etiquette",
    icon: Heart,
    items: [
      { title: "Japan", tips: ["Remove shoes indoors", "Bow when greeting", "Don't tip at restaurants", "Use both hands when giving/receiving items"] },
      { title: "Middle East", tips: ["Dress modestly", "Use right hand for eating", "Remove shoes in homes", "Respect prayer times"] },
      { title: "Europe", tips: ["Learn basic local phrases", "Tipping varies by country", "Dinner is later (8-10 PM)", "Personal space is valued"] },
    ],
  },
  {
    category: "Safety Tips",
    icon: Shield,
    items: [
      { title: "Documents", tips: ["Keep digital copies of passport", "Register with your embassy", "Travel insurance is essential", "Emergency contacts saved offline"] },
      { title: "Money", tips: ["Notify bank before traveling", "Carry some local currency", "Use RFID-blocking wallet", "Know exchange rates"] },
      { title: "Health", tips: ["Research required vaccinations", "Pack prescription medications", "Know local emergency numbers", "Stay hydrated"] },
    ],
  },
  {
    category: "Communication",
    icon: MessageCircle,
    items: [
      { title: "Language Apps", tips: ["Google Translate offline mode", "Duolingo for basics", "Local phrasebooks", "Point-and-speak cards"] },
      { title: "Connectivity", tips: ["Get local SIM or eSIM", "Download offline maps", "Use VPN if needed", "Wi-Fi calling apps"] },
    ],
  },
];

// ============================================================================
// LAYER 2: API & SERVICE LAYER
// ============================================================================

interface ItineraryDay {
  dayNumber: number;
  locations: {
    name: string;
    timeBlock: string;
    description: string;
    history: string;
    funFacts: string[];
    transport: { mode: string; cost: string; time: string }[];
  }[];
}

interface ItineraryResponse {
  tripTitle: string;
  summary: string;
  totalEstCost: string;
  days: ItineraryDay[];
}

interface ExploreData {
  cityName: string;
  country: string;
  vibes: string[];
  historicalSummary: string;
  mustVisitLandmarks: { name: string; description: string; bestTime: string }[];
  localTips: string[];
  imageUrl?: string;
}

const TravelService = {
  async callAI(prompt: string, retries = 5): Promise<string> {
    if (!API_KEY) {
      throw new Error("API key not configured. Please add your Groq API key.");
    }

    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
              {
                role: "system",
                content: "You are an expert travel planner. Always respond with valid JSON only, no markdown or extra text.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 4000,
          }),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
      } catch (error) {
        lastError = error as Error;
        if (attempt < retries - 1) {
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        }
      }
    }

    throw lastError || new Error("Failed after retries");
  },

  async generateItinerary(
    from: string,
    to: string,
    days: number,
    budget: string,
    interests: string[]
  ): Promise<ItineraryResponse> {
    const prompt = `Create a ${days}-day travel itinerary from ${from} to ${to} with a ${budget} budget.
    Traveler interests: ${interests.join(", ")}.
    
    Return ONLY valid JSON in this exact format:
    {
      "tripTitle": "Amazing ${to} Adventure",
      "summary": "Brief 2-sentence overview of the trip",
      "totalEstCost": "$X,XXX - $X,XXX",
      "days": [
        {
          "dayNumber": 1,
          "locations": [
            {
              "name": "Location Name",
              "timeBlock": "Morning",
              "description": "What to do here",
              "history": "Brief historical context",
              "funFacts": ["Interesting fact 1", "Interesting fact 2"],
              "transport": [
                { "mode": "Metro", "cost": "$2", "time": "15 min" }
              ]
            }
          ]
        }
      ]
    }
    
    Include 3 locations per day (Morning, Afternoon, Evening). Make it authentic and detailed.`;

    const response = await this.callAI(prompt);
    return JSON.parse(response);
  },

  async exploreCity(cityName: string): Promise<ExploreData> {
    const prompt = `Provide comprehensive travel information about ${cityName}.
    
    Return ONLY valid JSON in this exact format:
    {
      "cityName": "${cityName}",
      "country": "Country name",
      "vibes": ["Vibe 1", "Vibe 2", "Vibe 3"],
      "historicalSummary": "2-3 sentence historical overview",
      "mustVisitLandmarks": [
        {
          "name": "Landmark Name",
          "description": "Brief description",
          "bestTime": "Best time to visit"
        }
      ],
      "localTips": ["Tip 1", "Tip 2", "Tip 3"]
    }
    
    Include 5 landmarks and 5 local tips.`;

    const response = await this.callAI(prompt);
    return JSON.parse(response);
  },
};

// ============================================================================
// LAYER 3: CUSTOM HOOKS
// ============================================================================

type TripState = "idle" | "loading" | "success" | "error";

interface TripFormData {
  from: string;
  to: string;
  days: number;
  budget: string;
  interests: string[];
}

function useTravelPlanner() {
  const [tripState, setTripState] = useState<TripState>("idle");
  const [itinerary, setItinerary] = useState<ItineraryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generateTrip = useCallback(async (formData: TripFormData) => {
    setTripState("loading");
    setError(null);

    try {
      const result = await TravelService.generateItinerary(
        formData.from,
        formData.to,
        formData.days,
        formData.budget,
        formData.interests
      );
      setItinerary(result);
      setTripState("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate itinerary");
      setTripState("error");
    }
  }, []);

  const reset = useCallback(() => {
    setTripState("idle");
    setItinerary(null);
    setError(null);
  }, []);

  return { tripState, itinerary, error, generateTrip, reset };
}

function useExplorer() {
  const [exploreState, setExploreState] = useState<TripState>("idle");
  const [exploreData, setExploreData] = useState<ExploreData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const explore = useCallback(async (city: string) => {
    setExploreState("loading");
    setError(null);

    try {
      const result = await TravelService.exploreCity(city);
      setExploreData(result);
      setExploreState("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to explore city");
      setExploreState("error");
    }
  }, []);

  const reset = useCallback(() => {
    setExploreState("idle");
    setExploreData(null);
    setError(null);
  }, []);

  return { exploreState, exploreData, error, explore, reset };
}

// ============================================================================
// LAYER 4: COMPONENT LIBRARY
// ============================================================================

// Glass Card Component
function GlassCard({
  children,
  className = "",
  elevated = false,
  hover = false,
  onClick,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  hover?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  return (
    <div
      onClick={onClick}
      style={style}
      className={`
        ${elevated ? "glass-surface-elevated" : "glass-surface"}
        rounded-3xl p-6
        ${hover ? "hover-lift cursor-pointer" : ""}
        ${className}
      `}
    >
      {children}
    </div>
  );
}

// Primary Button
function PrimaryButton({
  children,
  onClick,
  disabled = false,
  loading = false,
  className = "",
  icon: Icon,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        relative overflow-hidden
        bg-gradient-to-r from-primary to-purple-500
        text-primary-foreground font-semibold
        px-6 py-3 rounded-2xl
        transition-all duration-300
        hover:shadow-glow hover:scale-[1.02]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100
        flex items-center justify-center gap-2
        ${className}
      `}
    >
      {loading ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : Icon ? (
        <Icon className="w-5 h-5" />
      ) : null}
      {children}
    </button>
  );
}

// Secondary Button
function SecondaryButton({
  children,
  onClick,
  className = "",
  active = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        px-4 py-2 rounded-xl
        border transition-all duration-300
        ${active
          ? "bg-primary/20 border-primary/50 text-foreground"
          : "bg-secondary/50 border-white/10 text-muted-foreground hover:text-foreground hover:border-white/20"
        }
        ${className}
      `}
    >
      {children}
    </button>
  );
}

// Input Component
function GlassInput({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  icon: Icon,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <div className="relative">
        {Icon && (
          <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        )}
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`
            w-full glass-input rounded-xl py-3 px-4
            ${Icon ? "pl-12" : ""}
            text-foreground placeholder:text-muted-foreground/50
            outline-none
          `}
        />
      </div>
    </div>
  );
}

// Loading Overlay
function LoadingOverlay({ message = "Generating your adventure..." }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md">
      <div className="text-center space-y-6 animate-fade-in">
        <div className="relative">
          <div className="w-20 h-20 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto" />
          <Plane className="w-8 h-8 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        <p className="text-xl font-medium text-foreground">{message}</p>
        <p className="text-sm text-muted-foreground">This may take a moment...</p>
      </div>
    </div>
  );
}

// Skeleton Loader
function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-shimmer rounded-xl ${className}`} />
  );
}

// Tab Button
function TabButton({
  children,
  active,
  onClick,
  icon: Icon,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        flex items-center gap-2 px-5 py-3 rounded-2xl
        font-medium transition-all duration-300
        ${active
          ? "bg-primary text-primary-foreground shadow-glow-sm"
          : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
        }
      `}
    >
      <Icon className="w-5 h-5" />
      <span className="hidden sm:inline">{children}</span>
    </button>
  );
}

// ============================================================================
// MAIN APP SECTIONS
// ============================================================================

// Trip Planner Section
function TripPlanner() {
  const { tripState, itinerary, error, generateTrip, reset } = useTravelPlanner();
  const [formData, setFormData] = useState<TripFormData>({
    from: "",
    to: "",
    days: 5,
    budget: "mid-range",
    interests: [],
  });

  const handleInterestToggle = (id: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(id)
        ? prev.interests.filter(i => i !== id)
        : [...prev.interests, id],
    }));
  };

  const handleSubmit = () => {
    if (!formData.from || !formData.to) return;
    generateTrip(formData);
  };

  if (tripState === "loading") {
    return <LoadingOverlay message="Crafting your perfect itinerary..." />;
  }

  if (tripState === "success" && itinerary) {
    return (
      <div className="space-y-8 animate-fade-in-up">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold gradient-text">{itinerary.tripTitle}</h2>
            <p className="text-muted-foreground mt-2">{itinerary.summary}</p>
          </div>
          <SecondaryButton onClick={reset}>Plan New Trip</SecondaryButton>
        </div>

        <div className="flex flex-wrap gap-4">
          <GlassCard className="flex-1 min-w-[200px]">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/20">
                <Calendar className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Duration</p>
                <p className="font-semibold">{itinerary.days.length} Days</p>
              </div>
            </div>
          </GlassCard>
          <GlassCard className="flex-1 min-w-[200px]">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-green-500/20">
                <Wallet className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Est. Cost</p>
                <p className="font-semibold">{itinerary.totalEstCost}</p>
              </div>
            </div>
          </GlassCard>
        </div>

        <div className="space-y-6">
          {itinerary.days.map((day, dayIndex) => (
            <GlassCard key={day.dayNumber} className="animate-fade-in-up" style={{ animationDelay: `${dayIndex * 100}ms` }}>
              <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                <span className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                  {day.dayNumber}
                </span>
                Day {day.dayNumber}
              </h3>
              <div className="space-y-4">
                {day.locations.map((location, locIndex) => (
                  <div
                    key={locIndex}
                    className="pl-6 border-l-2 border-primary/30 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-3 py-1 rounded-full bg-primary/20 text-primary">
                        {location.timeBlock}
                      </span>
                      <h4 className="font-semibold text-lg">{location.name}</h4>
                    </div>
                    <p className="text-muted-foreground">{location.description}</p>
                    <p className="text-sm text-muted-foreground/80 italic">{location.history}</p>
                    
                    {location.funFacts.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {location.funFacts.map((fact, i) => (
                          <span
                            key={i}
                            className="text-xs px-3 py-1 rounded-full bg-yellow-500/10 text-yellow-400 flex items-center gap-1"
                          >
                            <Lightbulb className="w-3 h-3" />
                            {fact}
                          </span>
                        ))}
                      </div>
                    )}
                    
                    {location.transport.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {location.transport.map((t, i) => (
                          <span
                            key={i}
                            className="text-xs px-3 py-1 rounded-full bg-secondary text-muted-foreground flex items-center gap-1"
                          >
                            {t.mode === "Metro" || t.mode === "Subway" ? <Train className="w-3 h-3" /> :
                             t.mode === "Bus" ? <Bus className="w-3 h-3" /> :
                             t.mode === "Taxi" || t.mode === "Uber" ? <Car className="w-3 h-3" /> :
                             <ArrowRight className="w-3 h-3" />}
                            {t.mode} • {t.time} • {t.cost}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold">
          Plan Your <span className="gradient-text">Dream Adventure</span>
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Tell us about your travel preferences and let AI craft the perfect itinerary for you.
        </p>
      </div>

      <GlassCard elevated className="max-w-3xl mx-auto space-y-8">
        {error && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-destructive" />
            <p className="text-destructive">{error}</p>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          <GlassInput
            label="From"
            value={formData.from}
            onChange={(v) => setFormData(prev => ({ ...prev, from: v }))}
            placeholder="Starting city"
            icon={MapPin}
          />
          <GlassInput
            label="Destination"
            value={formData.to}
            onChange={(v) => setFormData(prev => ({ ...prev, to: v }))}
            placeholder="Where to?"
            icon={Plane}
          />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <GlassInput
            label="Duration (days)"
            type="number"
            value={formData.days}
            onChange={(v) => setFormData(prev => ({ ...prev, days: parseInt(v) || 1 }))}
            icon={Calendar}
          />
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Budget Level</label>
            <div className="flex gap-2">
              {BUDGET_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  onClick={() => setFormData(prev => ({ ...prev, budget: option.id }))}
                  className={`
                    flex-1 p-3 rounded-xl border transition-all duration-300
                    ${formData.budget === option.id
                      ? "bg-primary/20 border-primary/50"
                      : "bg-secondary/50 border-white/10 hover:border-white/20"
                    }
                  `}
                >
                  <span className="text-2xl">{option.icon}</span>
                  <p className="font-medium text-sm mt-1">{option.label}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <label className="text-sm font-medium text-muted-foreground">Interests</label>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((interest) => {
              const Icon = interest.icon;
              const isSelected = formData.interests.includes(interest.id);
              return (
                <button
                  key={interest.id}
                  onClick={() => handleInterestToggle(interest.id)}
                  className={`
                    flex items-center gap-2 px-4 py-2 rounded-xl border transition-all duration-300
                    ${isSelected
                      ? "bg-primary/20 border-primary/50 text-foreground"
                      : "bg-secondary/50 border-white/10 text-muted-foreground hover:text-foreground hover:border-white/20"
                    }
                  `}
                >
                  <Icon className="w-4 h-4" />
                  {interest.label}
                  {isSelected && <Check className="w-4 h-4" />}
                </button>
              );
            })}
          </div>
        </div>

        <PrimaryButton
          onClick={handleSubmit}
          disabled={!formData.from || !formData.to}
          className="w-full"
          icon={Sparkles}
        >
          Generate Itinerary
        </PrimaryButton>
      </GlassCard>

      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-center">Popular Destinations</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {FEATURED_CITIES.map((city) => (
            <GlassCard
              key={city.name}
              hover
              className="text-center"
              onClick={() => setFormData(prev => ({ ...prev, to: city.name }))}
            >
              <span className="text-4xl">{city.image}</span>
              <h4 className="font-semibold mt-2">{city.name}</h4>
              <p className="text-xs text-muted-foreground">{city.country}</p>
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  );
}

// Explore Hub Section
function ExploreHub() {
  const { exploreState, exploreData, error, explore, reset } = useExplorer();
  const [searchCity, setSearchCity] = useState("");

  const handleSearch = () => {
    if (!searchCity.trim()) return;
    explore(searchCity);
  };

  if (exploreState === "loading") {
    return <LoadingOverlay message={`Discovering ${searchCity}...`} />;
  }

  if (exploreState === "success" && exploreData) {
    return (
      <div className="space-y-8 animate-fade-in-up">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold">
              <span className="gradient-text">{exploreData.cityName}</span>, {exploreData.country}
            </h2>
            <div className="flex flex-wrap gap-2 mt-3">
              {exploreData.vibes.map((vibe, i) => (
                <span
                  key={i}
                  className="px-3 py-1 rounded-full bg-primary/20 text-primary text-sm"
                >
                  {vibe}
                </span>
              ))}
            </div>
          </div>
          <SecondaryButton onClick={reset}>Explore Another</SecondaryButton>
        </div>

        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2">
            <GlassCard className="h-full flex items-center justify-center min-h-[300px]">
              <div className="text-center space-y-4">
                <Globe className="w-24 h-24 text-primary/50 mx-auto" />
                <p className="text-muted-foreground text-sm">
                  AI-generated city image would appear here
                </p>
              </div>
            </GlassCard>
          </div>
          <div className="lg:col-span-3 space-y-6">
            <GlassCard>
              <h3 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" />
                Historical Overview
              </h3>
              <p className="text-muted-foreground">{exploreData.historicalSummary}</p>
            </GlassCard>
            <GlassCard>
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-yellow-400" />
                Local Tips
              </h3>
              <ul className="space-y-2">
                {exploreData.localTips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2 text-muted-foreground">
                    <Check className="w-4 h-4 text-green-400 mt-1 flex-shrink-0" />
                    {tip}
                  </li>
                ))}
              </ul>
            </GlassCard>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-2xl font-semibold flex items-center gap-2">
            <Landmark className="w-6 h-6 text-primary" />
            Must-Visit Landmarks
          </h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {exploreData.mustVisitLandmarks.map((landmark, i) => (
              <GlassCard key={i} hover className="animate-fade-in-up" style={{ animationDelay: `${i * 100}ms` }}>
                <h4 className="font-semibold text-lg mb-2">{landmark.name}</h4>
                <p className="text-muted-foreground text-sm mb-3">{landmark.description}</p>
                <span className="text-xs px-3 py-1 rounded-full bg-primary/20 text-primary">
                  <Clock className="w-3 h-3 inline mr-1" />
                  Best: {landmark.bestTime}
                </span>
              </GlassCard>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold">
          Explore the <span className="gradient-text">World</span>
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Discover hidden gems, local secrets, and must-see attractions in any city.
        </p>
      </div>

      <GlassCard elevated className="max-w-2xl mx-auto">
        {error && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 flex items-center gap-3 mb-6">
            <AlertCircle className="w-5 h-5 text-destructive" />
            <p className="text-destructive">{error}</p>
          </div>
        )}
        
        <div className="flex gap-3">
          <div className="flex-1">
            <GlassInput
              label=""
              value={searchCity}
              onChange={setSearchCity}
              placeholder="Enter a city name..."
              icon={Search}
            />
          </div>
          <PrimaryButton onClick={handleSearch} disabled={!searchCity.trim()} icon={Compass}>
            Explore
          </PrimaryButton>
        </div>
      </GlassCard>

      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-center">Quick Explore</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {FEATURED_CITIES.map((city) => (
            <GlassCard
              key={city.name}
              hover
              className="text-center"
              onClick={() => {
                setSearchCity(city.name);
                explore(city.name);
              }}
            >
              <span className="text-4xl">{city.image}</span>
              <h4 className="font-semibold mt-2">{city.name}</h4>
              <p className="text-xs text-muted-foreground mt-1">{city.vibe}</p>
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  );
}

// Handbook Section
function Handbook() {
  const [activeCategory, setActiveCategory] = useState(HANDBOOK_CONTENT[0].category);

  const currentContent = HANDBOOK_CONTENT.find(c => c.category === activeCategory);

  return (
    <div className="space-y-8">
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold">
          Traveler's <span className="gradient-text">Handbook</span>
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Essential guides and cultural insights for the savvy traveler.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        {HANDBOOK_CONTENT.map((section) => {
          const Icon = section.icon;
          return (
            <button
              key={section.category}
              onClick={() => setActiveCategory(section.category)}
              className={`
                flex items-center gap-2 px-5 py-3 rounded-2xl
                font-medium transition-all duration-300
                ${activeCategory === section.category
                  ? "bg-primary text-primary-foreground shadow-glow-sm"
                  : "glass-surface text-muted-foreground hover:text-foreground"
                }
              `}
            >
              <Icon className="w-5 h-5" />
              {section.category}
            </button>
          );
        })}
      </div>

      {currentContent && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
          {currentContent.items.map((item, i) => (
            <GlassCard key={item.title} className="animate-fade-in-up" style={{ animationDelay: `${i * 100}ms` }}>
              <h3 className="text-xl font-semibold mb-4 gradient-text">{item.title}</h3>
              <ul className="space-y-3">
                {item.tips.map((tip, j) => (
                  <li key={j} className="flex items-start gap-3 text-muted-foreground">
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-primary" />
                    </div>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================

type TabId = "planner" | "explore" | "handbook";

const Index = () => {
  const [activeTab, setActiveTab] = useState<TabId>("planner");

  return (
    <div className="min-h-screen bg-background">
      {/* Ambient Background Effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 glass-surface-elevated border-b border-white/10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center shadow-glow-sm">
                <Compass className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-2xl font-bold">
                Nomad<span className="gradient-text">AI</span>
              </h1>
            </div>

            <nav className="flex items-center gap-2">
              <TabButton
                active={activeTab === "planner"}
                onClick={() => setActiveTab("planner")}
                icon={Plane}
              >
                Trip Planner
              </TabButton>
              <TabButton
                active={activeTab === "explore"}
                onClick={() => setActiveTab("explore")}
                icon={Globe}
              >
                Explore
              </TabButton>
              <TabButton
                active={activeTab === "handbook"}
                onClick={() => setActiveTab("handbook")}
                icon={BookOpen}
              >
                Handbook
              </TabButton>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-12 relative z-10">
        {activeTab === "planner" && <TripPlanner />}
        {activeTab === "explore" && <ExploreHub />}
        {activeTab === "handbook" && <Handbook />}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 mt-20">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-primary" />
              <span className="font-semibold">NomadAI</span>
              <span className="text-muted-foreground text-sm">— Your AI Travel Companion</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2024 NomadAI. Powered by AI.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
