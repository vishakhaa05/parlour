import React from 'react';
import { Link } from 'react-router-dom';
import { 
  CalendarCheck, 
  ArrowRight
} from 'lucide-react';

const Hero: React.FC = () => {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#FFF9FA] via-[#FEF3F9] to-[#FFF9FA] py-12 sm:py-16 lg:py-20 border-b border-[#FCE7F0]/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          
          {/* Left Content Column */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            
            {/* Top Pill Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFEBF2] border border-[#FBCFE8] text-[#D81B60] text-xs font-semibold tracking-wide shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#FA4D89] animate-pulse" />
              <span>Premium Salon &amp; Spa Experience</span>
            </div>

            {/* Main Headline */}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[56px] text-[#1F2937] leading-[1.12] tracking-tight font-medium">
              Your Beauty <br className="hidden sm:inline" />
             <span className="text-[#FA4D89] italic font-serif">Our Honours</span>
            </h1>
              
            {/* Subheadline description */}
            <p className="text-[#4B5563] text-base sm:text-lg leading-relaxed max-w-2xl">
              At Sri Ambeeka Beauty Parlour, we bring together beauty, care, and relaxation. Our dedicated team is committed to enhancing your natural beauty with personalized treatments, quality products, and a touch of elegance. 💗
            </p>
            

            {/* Action CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <Link to="/book" className="w-full sm:w-auto">
                <button className="w-full sm:w-auto bg-[#FA4D89] hover:bg-[#E11D74] text-white font-semibold px-8 py-3.5 rounded-full shadow-salon hover:shadow-salon-hover hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-2.5 text-sm sm:text-base">
                  <CalendarCheck className="w-5 h-5" />
                  <span>Book Appointment</span>
                </button>
              </Link>

              <Link to="/content" className="w-full sm:w-auto">
                <button className="w-full sm:w-auto bg-transparent hover:bg-[#FFF0F5] text-[#FA4D89] font-semibold px-7 py-3.5 rounded-full border-2 border-[#FA4D89] hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-2 text-sm sm:text-base">
                  <span>Explore Treatments</span>
                  <ArrowRight className="w-4 h-4 text-[#FA4D89]" />
                </button>
              </Link>
            </div>

          </div>

          {/* Right Hero Image Column with High-Resolution /hero.png & Floating Badges */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-md sm:max-w-lg lg:max-w-none">
              
              {/* Organic Curved Wave Layers in Background */}
              <div className="relative rounded-3xl p-4 sm:p-6 bg-gradient-to-tr from-[#FCE7F0]/70 via-[#FFF0F5]/80 to-[#FEF3F9] border border-pink-100/60 shadow-lg shadow-pink-100/50 flex items-center justify-center overflow-visible">
                
                {/* Decorative background aura waves */}
                <div className="absolute -top-6 -right-6 w-48 h-48 bg-[#FBCFE8]/40 rounded-full blur-2xl pointer-events-none" />
                <div className="absolute -bottom-6 -left-6 w-48 h-48 bg-[#FDE2EC]/50 rounded-full blur-2xl pointer-events-none" />

                {/* High-Resolution Hero Visual */}
                <img
                  src="/hero.png"
                  alt="Sri Ambeeka Beauty Parlour & Spa Zone - Where Timeless Beauty Meets Mindful Care"
                  className="relative z-10 w-full h-auto max-h-[420px] object-contain drop-shadow-md select-none transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>

            </div>
          </div>

        </div>

      </div>
    </section>
  );
};

export default Hero;
