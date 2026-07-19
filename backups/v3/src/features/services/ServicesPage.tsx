import React from "react";
import { Scissors, Sparkles, Heart, MapPin, Calendar, ArrowRight } from "lucide-react";

interface ServiceItem {
  id: string;
  name: string;
  duration: string;
  price: string;
  description: string;
}

const serviceCategories = [
  {
    title: "Styling & Cut",
    icon: Scissors,
    services: [
      {
        id: "s1",
        name: "Couture Cut & Style",
        duration: "60 mins",
        price: "$120+",
        description: "Personalized consultation, signature shampoo service, bespoke cut, and master blow-dry styling.",
      },
      {
        id: "s2",
        name: "Signature Blowout & Wave",
        duration: "45 mins",
        price: "$65+",
        description: "Luxury wash, scalp massage, and custom professional styling using premier tools and volume-enhancing therapy.",
      }
    ]
  },
  {
    title: "Artistic Color",
    icon: Sparkles,
    services: [
      {
        id: "c1",
        name: "Bespoke Balayage",
        duration: "150 mins",
        price: "$240+",
        description: "Hand-painted dimensional painting tailored to harmonize beautifully with your natural features and movement.",
      },
      {
        id: "c2",
        name: "Luxe Full Color & Gloss",
        duration: "120 mins",
        price: "$160+",
        description: "Rich, multi-tonal permanent custom formulation finished with a high-shine glossing treatment.",
      }
    ]
  },
  {
    title: "Rituals & Care",
    icon: Heart,
    services: [
      {
        id: "t1",
        name: "Caviar Scalp & Hair Therapy",
        duration: "45 mins",
        price: "$95+",
        description: "Rejuvenating, deeply restorative botanical mask infused with luxury oils to re-establish pristine cuticular health.",
      }
    ]
  }
];

export default function ServicesPage() {
  return (
    <div className="min-h-screen bg-brand-sand text-brand-charcoal font-sans flex flex-col selection:bg-[#f3f1eb]">
      
      {/* Navigation Bar */}
      <nav className="h-20 px-6 md:px-12 flex justify-between items-center border-b border-brand-border bg-[#fafaf9]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center space-x-12">
          <span className="text-xl md:text-2xl font-serif italic tracking-tight font-semibold text-brand-forest">
            Aurelia Salon
          </span>
          <div className="hidden md:flex space-x-8 text-xs uppercase tracking-[0.2em] font-medium">
            <span className="cursor-pointer text-brand-muted hover:text-brand-sage transition-colors">The Atelier</span>
            <span className="cursor-pointer text-brand-sage font-bold underline underline-offset-8">Services</span>
            <span className="cursor-pointer text-brand-muted hover:text-brand-sage transition-colors">Artisans</span>
            <span className="cursor-pointer text-brand-muted hover:text-brand-sage transition-colors">Boutique</span>
          </div>
        </div>
        <button className="px-5 py-2 md:px-6 md:py-2.5 bg-brand-green text-brand-sand rounded-full text-[11px] uppercase tracking-widest font-semibold hover:bg-brand-green-hover transition-all duration-300 shadow-xs">
          Book Experience
        </button>
      </nav>

      <div className="flex-grow max-w-7xl w-full mx-auto px-6 md:px-12 py-12 md:py-16">
        
        {/* Top Hero Layout */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center mb-24">
          
          {/* Hero Content (Left) */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-8 pr-0 lg:pr-8">
            <div className="space-y-4">
              <span className="text-xs uppercase tracking-[0.25em] text-brand-sage font-semibold">
                Maison de Beauté
              </span>
              <h1 className="text-5xl md:text-7xl font-serif leading-[1.1] text-brand-forest tracking-tight">
                Bespoke Artistry <br />
                <span className="italic font-light">For Your Tresses</span>
              </h1>
              <p className="max-w-md text-base leading-relaxed text-brand-muted font-light italic">
                A sanctuary of organic beauty and precision technique, dedicated to the unique texture and rhythm of your hair.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-6 border-t border-brand-border">
              <div className="space-y-2">
                <span className="text-[10px] uppercase tracking-[0.3em] text-brand-sage font-bold flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 stroke-[1.5]" /> Location
                </span>
                <p className="text-sm font-medium text-brand-charcoal">
                  128 Juniper Avenue<br/>Chelsea District, London
                </p>
              </div>
              <div className="space-y-2">
                <span className="text-[10px] uppercase tracking-[0.3em] text-brand-sage font-bold flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 stroke-[1.5]" /> Availability
                </span>
                <p className="text-sm font-medium text-brand-charcoal">
                  Tuesday — Saturday<br/>09:00 — 19:00
                </p>
              </div>
            </div>
          </div>

          {/* Visual Section & Showcase (Right) */}
          <div className="lg:col-span-5 relative bg-brand-border/40 rounded-3xl p-8 flex items-center justify-center min-h-[360px] md:min-h-[440px]">
            <div className="w-full h-80 rounded-[180px] overflow-hidden border-[8px] border-white shadow-xl relative bg-gradient-to-tr from-[#C5C2B9] to-[#E8E6E1]/50 flex flex-col justify-center items-center">
               <div className="absolute inset-0 bg-[#DEDBD2] opacity-20"></div>
               <div className="text-center px-8 z-10">
                 <span className="text-3xl font-serif italic text-brand-forest mb-1 block">The Ritual</span>
                 <div className="w-12 h-[1px] bg-brand-sage mx-auto my-3"></div>
                 <p className="text-[10px] uppercase tracking-[0.2em] leading-relaxed text-brand-muted font-medium">
                   Organic botanicals &<br/>Sustainable luxury
                 </p>
               </div>
            </div>

            {/* Floating Detail Card */}
            <div className="absolute -bottom-4 right-4 md:-left-6 bg-white p-5 rounded-2xl shadow-lg border border-brand-sand w-64 z-20">
              <div className="flex space-x-1 mb-2">
                <div className="w-1.5 h-1.5 rounded-full bg-brand-sage"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-brand-border"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-brand-border"></div>
              </div>
              <p className="text-xs leading-relaxed text-brand-muted font-normal">
                Our signature <span className="text-brand-green font-semibold italic">Botanical Scalp Renewal</span> is now included in all seasonal styling packages.
              </p>
            </div>
          </div>

        </section>

        {/* Brand Divider */}
        <div className="h-[1px] w-full bg-brand-border my-16" />

        {/* Services Menu Section */}
        <section id="services-menu" className="space-y-16">
          <header className="max-w-md">
            <span className="text-xs uppercase tracking-[0.25em] text-brand-sage font-semibold">
              The Collection
            </span>
            <h2 className="text-3xl md:text-4xl font-serif font-light text-brand-forest mt-1 mb-4">
              Signature Services
            </h2>
            <p className="text-sm text-brand-muted leading-relaxed font-light">
              Each experience features custom formulations, deep aromatic treatments, and expert design.
            </p>
          </header>

          <div className="space-y-16">
            {serviceCategories.map((category) => {
              const Icon = category.icon;
              return (
                <section key={category.title} className="space-y-8">
                  <div className="flex items-center gap-3 border-b border-brand-border pb-4">
                    <div className="p-2 rounded-full bg-white/60 border border-brand-border/40 shadow-2xs">
                      <Icon className="w-4 h-4 text-brand-sage stroke-[1.5]" />
                    </div>
                    <h3 className="text-lg font-serif italic text-brand-forest font-medium tracking-wide">
                      {category.title}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
                    {category.services.map((service) => (
                      <div 
                        key={service.id} 
                        className="group flex flex-col justify-between p-6 rounded-2xl bg-white/40 border border-transparent hover:bg-white hover:border-brand-border hover:shadow-xs transition-all duration-300"
                      >
                        <div className="space-y-2">
                          <div className="flex justify-between items-baseline gap-4">
                            <h4 className="font-semibold text-base text-brand-charcoal tracking-tight group-hover:text-brand-sage transition-colors duration-200">
                              {service.name}
                            </h4>
                            <span className="text-base font-semibold text-brand-forest tracking-tight">
                              {service.price}
                            </span>
                          </div>
                          <p className="text-sm text-brand-muted font-light leading-relaxed">
                            {service.description}
                          </p>
                        </div>
                        <div className="mt-4 pt-4 border-t border-brand-border/10 flex items-center justify-between text-xs text-brand-sage tracking-wider uppercase font-medium">
                          <span>{service.duration}</span>
                          <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center gap-1 text-[10px]">
                            Reserve <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </section>

      </div>

      {/* Footer Strip */}
      <footer className="mt-auto bg-white border-t border-brand-border py-8 px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-wrap items-center justify-center gap-6 md:gap-8">
          <div className="flex items-center space-x-3">
            <span className="w-7 h-7 rounded-full border border-brand-border flex items-center justify-center text-[10px] font-medium text-brand-sage">01</span>
            <span className="text-xs font-semibold uppercase tracking-widest text-brand-charcoal">Signature Cuts</span>
          </div>
          <div className="flex items-center space-x-3 text-brand-border">
            <span className="w-7 h-7 rounded-full border border-brand-border flex items-center justify-center text-[10px] font-medium">02</span>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#C5C2B9]">Color Atelier</span>
          </div>
          <div className="flex items-center space-x-3 text-brand-border">
            <span className="w-7 h-7 rounded-full border border-brand-border flex items-center justify-center text-[10px] font-medium">03</span>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#C5C2B9]">Treatments</span>
          </div>
        </div>
        <div className="flex items-center space-x-6">
          <p className="text-xs text-brand-muted font-light">
            Complementary consultation is included with color.
          </p>
          <div className="hidden md:block h-8 w-[1px] bg-brand-border"></div>
          <p className="text-[10px] tracking-widest uppercase font-bold text-brand-sage">
            Follow @AureliaAtelier
          </p>
        </div>
      </footer>

    </div>
  );
}

