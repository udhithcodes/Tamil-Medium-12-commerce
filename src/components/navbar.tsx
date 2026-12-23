"use client";

import Link from "next/link";
import { useTheme } from "@/components/theme-provider";
import { BookOpen, Moon, Sun, Menu, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface NavbarProps {
  user?: {
    id: string;
    name: string;
    email: string;
  } | null;
  lang?: "en" | "ta";
  onToggleLang?: () => void;
}

export function Navbar({ user, lang = "en", onToggleLang }: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--card)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary)] text-white">
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold">AI Study Companion</span>
            <span className="text-[11px] font-medium text-[var(--muted-foreground)] tamil-text">
              {lang === "ta" ? "ஸ்மார்ட் தேர்வுத் துணை" : "TN Class 12 & Beyond"}
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          <a href="#how-it-works" className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
            {lang === "ta" ? "செயல்முறை" : "How it works"}
          </a>
          <a href="#subjects" className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
            {lang === "ta" ? "பாடங்கள்" : "Subjects"}
          </a>
          <a href="#features" className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
            {lang === "ta" ? "சிறப்பம்சங்கள்" : "Features"}
          </a>
          <a href="#faq" className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
            {lang === "ta" ? "கேள்விகள்" : "FAQ"}
          </a>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {onToggleLang && (
            <Button variant="outline" size="sm" onClick={onToggleLang} aria-label="Toggle language">
              {lang === "en" ? "தமிழ்" : "English"}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          {user ? (
            <Link href="/dashboard">
              <Button size="sm">Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  {lang === "ta" ? "உள்நுழைக" : "Log in"}
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">
                  {lang === "ta" ? "இலவசமாகத் தொடங்குங்கள்" : "Get Started"}
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 md:hidden hover:bg-[var(--muted)]"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[var(--border)] bg-[var(--card)] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <a href="#how-it-works" onClick={() => setMobileOpen(false)} className="text-sm font-medium">
              How it works
            </a>
            <a href="#subjects" onClick={() => setMobileOpen(false)} className="text-sm font-medium">
              Subjects
            </a>
            <a href="#features" onClick={() => setMobileOpen(false)} className="text-sm font-medium">
              Features
            </a>
            <a href="#faq" onClick={() => setMobileOpen(false)} className="text-sm font-medium">
              FAQ
            </a>
            <div className="flex items-center gap-2 pt-2">
              {onToggleLang && (
                <Button variant="outline" size="sm" onClick={onToggleLang}>
                  {lang === "en" ? "தமிழ்" : "English"}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={toggleTheme}>
                {theme === "dark" ? "Light" : "Dark"}
              </Button>
            </div>
            <div className="flex gap-2 pt-1">
              <Link href="/login" className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/register" className="flex-1">
                <Button className="w-full" size="sm">
                  Register
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
