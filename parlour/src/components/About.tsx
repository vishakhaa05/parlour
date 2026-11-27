import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, HeartHandshake, Leaf, Heart } from 'lucide-react';

const About: React.FC = () => {
  return (
    <section id="about" className="py-20 md:py-28 bg-[#FFF9FA] scroll-mt-20 border-b border-[#FCE7F0]/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Column: Redesigned Circular Salon Image Frame */}
          <div className="lg:col-span-5 order-2 lg:order-1 flex justify-center">
            <div className="relative">
              {/* Circular Frame with object-fit: contain to display complete image without cropping */}
              <div className="w-64 h-64 sm:w-80 sm:h-80 lg:w-[380px] lg:h-[380px] rounded-full overflow-hidden shadow-xl shadow-pink-100/70 border-4 sm:border-8 border-white bg-gradient-to-tr from-[#FFF0F5] to-[#FFF9FA] flex items-center justify-center p-3 sm:p-4 ring-1 ring-[#FCE7F0]">
                <img
                  src="/image4.png"
                  alt="Inside Sri Ambeeka Beauty Parlour & Spa"
                  className="w-full h-full object-contain object-center rounded-full select-none"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Introduction Content */}
          <div className="lg:col-span-7 order-1 lg:order-2 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF0F5] text-[#FA4D89] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>About Shree Ambika</span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#1F2937] leading-tight">
              Know more about shree ambeeka beauty parlor and spa zone <span className="text-[#FA4D89] italic">Radiant Glow</span>
            </h2>

            {/* Short paragraph below About heading */}
            <p className="text-[#4B5563] text-base sm:text-lg leading-relaxed max-w-2xl">
              At Sri Ambeeka Beauty Parlour, we bring together beauty, care, and relaxation. Our dedicated team is committed to enhancing your natural beauty with personalized treatments, quality products, and a touch of elegance.
            </p>

            {/* Feature Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 text-left">
              <div className="p-4 rounded-2xl bg-white border border-[#FCE7F0] shadow-2xs">
                <Leaf className="w-5 h-5 text-[#FA4D89] mb-2" />
                <h4 className="font-bold text-sm text-[#1F2937]">Pure Botanicals</h4>
                <p className="text-xs text-[#4B5563] mt-1">100% skin-safe, certified organic and cruelty-free formulas.</p>
              </div>

              {/* Personalized Beauty Care */}
              <div className="p-4 rounded-2xl bg-white border border-[#FCE7F0] shadow-2xs">
                <Heart className="w-5 h-5 text-[#FA4D89] mb-2" />
                <h4 className="font-bold text-sm text-[#1F2937]">Personalized Beauty Care</h4>
                <p className="text-xs text-[#4B5563] mt-1">Beauty treatments thoughtfully tailored to your needs.</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#FCE7F0] shadow-2xs">
                <HeartHandshake className="w-5 h-5 text-[#FA4D89] mb-2" />
                <h4 className="font-bold text-sm text-[#1F2937]">Hygienic Space</h4>
                <p className="text-xs text-[#4B5563] mt-1">Strict sterilization, hospital-grade sanitization, and comfort.</p>
              </div>
            </div>

            <div className="pt-2 flex justify-center lg:justify-start">
              <Link to="/content">
                <button className="bg-white hover:bg-[#FFF0F5]/50 text-[#FA4D89] font-semibold px-6 py-3 rounded-full border border-[#F9A8D4] transition shadow-2xs text-sm">
                  Discover Our Treatment Philosophy
                </button>
              </Link>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
};

export default About;
