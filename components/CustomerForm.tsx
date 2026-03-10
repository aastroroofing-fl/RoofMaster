/// <reference types="google.maps" />

import React, { useState, useEffect, useRef } from 'react';
import { CustomerInfo } from '../types';
import { GoogleGenAI, Type } from "@google/genai";
import { User, MapPin, Mail, Phone, ArrowRight, Sparkles, Search, Loader2, Clipboard, ChevronDown, ChevronUp, Crosshair } from 'lucide-react';

interface CustomerFormProps {
  onComplete: (info: CustomerInfo) => void;
}

// 1. Mock Database for demonstration
const MOCK_DB: CustomerInfo[] = [
  { name: "Alice Smith", address: "101 Main St, Springfield, IL 62701", email: "alice.smith@example.com", phone: "(555) 101-2020" },
  { name: "Bob Jones", address: "4500 Sunset Blvd, Los Angeles, CA 90027", email: "bob.jones@test.com", phone: "(310) 555-9999" },
  { name: "Charlie Brown", address: "123 Peanuts Rd, Minneapolis, MN 55401", email: "charlie@peanuts.com", phone: "(612) 555-0000" }
];

const CustomerForm: React.FC<CustomerFormProps> = ({ onComplete }) => {
  const [info, setInfo] = useState<CustomerInfo>({
    name: '',
    address: '',
    email: '',
    phone: '',
  });

  // Autocomplete States
  const [addressSuggestions, setAddressSuggestions] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [showAddressSuggestions, setShowAddressSuggestions] = useState(false);
  const [isFetchingAddress, setIsFetchingAddress] = useState(false);
  
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const sessionToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  
  // Geolocation State
  const [userLocation, setUserLocation] = useState<{lat: number, lon: number} | null>(null);
  
  // Existing Customer States
  const [foundCustomer, setFoundCustomer] = useState<CustomerInfo | null>(null);
  
  // AI Paste States
  const [showPasteInput, setShowPasteInput] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [isAiProcessing, setIsAiProcessing] = useState(false);

  const addressDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- Logic: Get User Location on Mount ---
  useEffect(() => {
    if (window.google && !autocompleteService.current) {
      autocompleteService.current = new google.maps.places.AutocompleteService();
      sessionToken.current = new google.maps.places.AutocompleteSessionToken();
    }

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lon: position.coords.longitude
          });
        },
        (error) => {
          console.debug("Geolocation access denied or failed", error);
        }
      );
    }
  }, []);

  // --- Logic: Check Mock DB for Name ---
  useEffect(() => {
    if (info.name.length > 2) {
      const match = MOCK_DB.find(c => c.name.toLowerCase() === info.name.toLowerCase());
      setFoundCustomer(match || null);
    } else {
      setFoundCustomer(null);
    }
  }, [info.name]);

  const populateCustomer = () => {
    if (foundCustomer) {
      setInfo(foundCustomer);
      setFoundCustomer(null); // Hide prompt
    }
  };

  // --- Logic: Address Autocomplete ---
  const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInfo({ ...info, address: val });

    if (addressDebounceRef.current) clearTimeout(addressDebounceRef.current);

    // Start searching after 3 chars (e.g. "995")
    if (val.length < 3) {
      setAddressSuggestions([]);
      setShowAddressSuggestions(false);
      return;
    }

    setIsFetchingAddress(true);
    addressDebounceRef.current = setTimeout(async () => {
      if (!autocompleteService.current) {
        setIsFetchingAddress(false);
        return;
      }

      try {
        const request: google.maps.places.AutocompletionRequest = {
          input: val,
          sessionToken: sessionToken.current || undefined,
          componentRestrictions: { country: 'us' },
        };

        if (userLocation) {
          request.locationBias = {
            lat: userLocation.lat,
            lng: userLocation.lon
          };
        }

        autocompleteService.current.getPlacePredictions(request, (predictions, status) => {
          if (status !== google.maps.places.PlacesServiceStatus.OK || !predictions) {
            setAddressSuggestions([]);
            setShowAddressSuggestions(false);
          } else {
            setAddressSuggestions(predictions);
            setShowAddressSuggestions(true);
          }
          setIsFetchingAddress(false);
        });
      } catch (err) {
        console.error("Address fetch error", err);
        setIsFetchingAddress(false);
      }
    }, 400); 
  };

  const selectAddress = (item: google.maps.places.AutocompletePrediction) => {
    setInfo({ ...info, address: item.description });
    setShowAddressSuggestions(false);
    // Refresh session token for next search
    sessionToken.current = new google.maps.places.AutocompleteSessionToken();
  };

  // --- Logic: AI Text Parser ---
  const handleAiFill = async () => {
    if (!pasteText.trim()) return;
    setIsAiProcessing(true);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Extract customer contact information from the following text. 
        Return a JSON object with keys: name, address, email, phone. 
        For address, format strictly as "Street, City, State Zip" (remove County and Country/USA).
        If a field is missing, return an empty string for it.
        
        Text to parse:
        "${pasteText}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              address: { type: Type.STRING },
              email: { type: Type.STRING },
              phone: { type: Type.STRING },
            },
            required: ["name", "address", "email", "phone"]
          }
        }
      });

      if (response.text) {
        const data = JSON.parse(response.text);
        setInfo({
          name: data.name || info.name,
          address: data.address || info.address,
          email: data.email || info.email,
          phone: data.phone || info.phone
        });
        
        // Clean up UI
        setPasteText("");
        setShowPasteInput(false);
      }
    } catch (error) {
      console.error("AI Parse Error:", error);
      alert("Could not extract information. Please check your API key.");
    } finally {
      setIsAiProcessing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (info.name && info.address) {
      onComplete(info);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700 relative">
        
        {/* Header */}
        <div className="mb-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-2">New Project</h2>
          <p className="text-slate-400">Enter customer details to begin.</p>
        </div>

        {/* AI Auto-Fill Section */}
        <div className="mb-6 bg-indigo-900/20 border border-indigo-500/30 rounded-lg overflow-hidden">
          <button 
            type="button"
            onClick={() => setShowPasteInput(!showPasteInput)}
            className="w-full flex items-center justify-between p-3 text-indigo-300 hover:bg-indigo-900/30 transition-colors"
          >
            <div className="flex items-center text-sm font-semibold">
              <Sparkles size={16} className="mr-2 text-indigo-400" />
              AI Magic Auto-Fill
            </div>
            {showPasteInput ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          
          {showPasteInput && (
            <div className="p-3 pt-0 animate-in slide-in-from-top-2">
              <p className="text-xs text-indigo-200/70 mb-2">
                Paste email signature, notes, or raw text below.
              </p>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="e.g. John Doe, 123 Main St..."
                className="w-full bg-slate-900/50 border border-indigo-500/30 rounded-md p-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-400 mb-2 h-24 resize-none"
              />
              <button
                type="button"
                onClick={handleAiFill}
                disabled={isAiProcessing || !pasteText.trim()}
                className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white text-xs font-bold py-2 rounded flex items-center justify-center transition-colors"
              >
                {isAiProcessing ? (
                  <>
                    <Loader2 size={12} className="animate-spin mr-2" />
                    Extracting Info...
                  </>
                ) : (
                  <>
                    <Sparkles size={12} className="mr-2" />
                    Fill Form
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Name Field with Auto-populate Prompt */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Customer Name</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <User size={18} className="text-slate-500" />
              </div>
              <input
                required
                type="text"
                className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-10 pr-4 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="John Doe"
                value={info.name}
                onChange={(e) => setInfo({ ...info, name: e.target.value })}
                autoComplete="off"
              />
            </div>
            
            {/* Existing Customer Found Alert */}
            {foundCustomer && (
              <div className="mt-2 bg-emerald-900/30 border border-emerald-800 rounded-lg p-3 flex items-center justify-between animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center text-emerald-300 text-sm">
                  <Clipboard size={14} className="mr-2" />
                  <span>Found in database!</span>
                </div>
                <button
                  type="button"
                  onClick={populateCustomer}
                  className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded font-medium transition-colors"
                >
                  Auto-fill
                </button>
              </div>
            )}
          </div>

          {/* Address Field with Autocomplete */}
          <div className="relative">
            <div className="flex justify-between items-end mb-1">
               <label className="block text-sm font-medium text-slate-300">Property Address</label>
               {userLocation && <span className="text-[10px] text-emerald-400 flex items-center"><Crosshair size={10} className="mr-1"/> Near You</span>}
            </div>
            
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MapPin size={18} className="text-slate-500" />
              </div>
              <input
                required
                type="text"
                className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-10 pr-10 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="Start typing address..."
                value={info.address}
                onChange={handleAddressChange}
                onBlur={() => setTimeout(() => setShowAddressSuggestions(false), 200)} // Delay hide to allow click
                autoComplete="off"
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-500">
                {isFetchingAddress ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              </div>
            </div>

            {/* Address Suggestions Dropdown */}
            {showAddressSuggestions && addressSuggestions.length > 0 && (
              <div className="absolute z-50 left-0 right-0 mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                {addressSuggestions.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectAddress(item)}
                    className="w-full text-left px-4 py-3 text-sm text-slate-300 hover:bg-slate-700 hover:text-white transition-colors border-b border-slate-700/50 last:border-0 truncate flex items-center"
                  >
                     <MapPin size={14} className="mr-2 text-slate-500 shrink-0" />
                    {item.description}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Email & Phone */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Email</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail size={18} className="text-slate-500" />
                </div>
                <input
                  type="email"
                  className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-10 pr-4 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  placeholder="john@example.com"
                  value={info.email}
                  onChange={(e) => setInfo({ ...info, email: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Phone</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Phone size={18} className="text-slate-500" />
                </div>
                <input
                  type="tel"
                  className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-10 pr-4 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  placeholder="(555) 123-4567"
                  value={info.phone}
                  onChange={(e) => setInfo({ ...info, phone: e.target.value })}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-lg flex items-center justify-center transition-colors shadow-lg hover:shadow-blue-500/25"
          >
            Start Measurement
            <ArrowRight size={20} className="ml-2" />
          </button>
        </form>

        {/* Mock DB Hint */}
        <div className="mt-6 text-center text-xs text-slate-600">
           Tip: Try typing "Alice Smith" or "Bob Jones" to test database auto-fill.
        </div>

      </div>
    </div>
  );
};

export default CustomerForm;