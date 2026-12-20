"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

type Quote = {
  text: string;
  name: string;
  role: string;
};

const QUOTES: Quote[] = [
  {
    text: "Wherever the art of medicine is loved, there is also a love of humanity.",
    name: "Hippocrates",
    role: "Physician · Ancient Greece",
  },
  {
    text: "The very first requirement in a hospital is that it should do the sick no harm.",
    name: "Florence Nightingale",
    role: "Founder of modern nursing",
  },
  {
    text: "The good physician treats the disease; the great physician treats the patient who has the disease.",
    name: "William Osler",
    role: "Physician & medical educator",
  },
  {
    text: "Of all the forms of inequality, injustice in health care is the most shocking and inhumane.",
    name: "Martin Luther King Jr.",
    role: "Civil rights leader",
  },
  {
    text: "Science knows no country, because knowledge belongs to humanity, and is the torch which illuminates the world.",
    name: "Louis Pasteur",
    role: "Microbiologist & chemist",
  },
  {
    text: "The purpose of human life is to serve, and to show compassion and the will to help others.",
    name: "Albert Schweitzer",
    role: "Physician & humanitarian",
  },
];

const ROTATION_MS = 4000;

export function AuthQuoteCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % QUOTES.length);
    }, ROTATION_MS);

    return () => window.clearInterval(timer);
  }, [paused]);

  const quote = QUOTES[index];

  return (
    <div
      className="max-w-[460px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
        Voices in medicine
      </p>

      <div key={index} className="enter mt-4 min-h-[250px]">
        <blockquote>
          <p className="text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-white xl:text-[30px]">
            &ldquo;{quote.text}&rdquo;
          </p>
          <footer className="mt-5">
            <p className="text-[13px] font-semibold text-white">{quote.name}</p>
            <p className="mt-0.5 text-[11.5px] text-white/55">{quote.role}</p>
          </footer>
        </blockquote>
      </div>

      <div className="mt-6 flex items-center gap-1.5">
        {QUOTES.map((item, i) => (
          <button
            key={item.name}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Show quote from ${item.name}`}
            aria-current={i === index ? "true" : undefined}
            className={cn(
              "h-1.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep",
              i === index
                ? "w-6 bg-brand-300"
                : "w-1.5 bg-white/25 hover:bg-white/45",
            )}
          />
        ))}
      </div>
    </div>
  );
}
