import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Stethoscope, Calendar, Shield, Star, ArrowRight,
  Heart, Brain, Eye, Bone, Baby, Activity, Clock,
} from "lucide-react";

const FEATURES = [
  { icon: Calendar, title: "Smart Booking",     color: "bg-blue-50 text-blue-600",    desc: "Book appointments in seconds with our intelligent calendar." },
  { icon: Shield,   title: "Verified Doctors",  color: "bg-green-50 text-green-600",  desc: "Every doctor is verified and credentialed by our admin team." },
  { icon: Clock,    title: "Real-time Updates", color: "bg-violet-50 text-violet-600", desc: "Live notifications for confirmations and schedule changes." },
  { icon: Star,     title: "Trusted Reviews",   color: "bg-amber-50 text-amber-600",  desc: "Genuine patient reviews to help you choose the right doctor." },
];

const SPECIALIZATIONS = [
  { icon: Heart,    label: "Cardiology",    color: "text-red-500 bg-red-50" },
  { icon: Brain,    label: "Neurology",     color: "text-violet-500 bg-violet-50" },
  { icon: Eye,      label: "Ophthalmology", color: "text-blue-500 bg-blue-50" },
  { icon: Bone,     label: "Orthopedics",   color: "text-orange-500 bg-orange-50" },
  { icon: Baby,     label: "Pediatrics",    color: "text-pink-500 bg-pink-50" },
  { icon: Activity, label: "Cardiology",    color: "text-teal-500 bg-teal-50" },
];

const STATS = [
  { value: "500+", label: "Verified Doctors" },
  { value: "50K+", label: "Happy Patients" },
  { value: "4.9★", label: "Average Rating" },
  { value: "24/7", label: "Support" },
];

const fadeUp = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } };
const stagger = { show: { transition: { staggerChildren: 0.1 } } };

export default function Landing() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      {/* Navbar */}
      <nav className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled ? "bg-white/90 backdrop-blur-md border-b border-gray-100 shadow-sm" : "bg-transparent"
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-medical rounded-lg flex items-center justify-center">
              <Stethoscope className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">MediBook</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login"    className="btn-ghost text-sm">Sign In</Link>
            <Link to="/register" className="btn-primary text-sm">Get Started</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-28 pb-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-50 via-white to-medical-50 pointer-events-none" />
        <div className="absolute top-20 right-10 w-72 h-72 bg-primary-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse-slow" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-medical-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse-slow" />

        <div className="relative max-w-5xl mx-auto text-center">
          <motion.div initial="hidden" animate="show" variants={stagger} className="flex flex-col items-center">
            <motion.span variants={fadeUp} className="inline-flex items-center gap-2 bg-primary-50 text-primary-700 text-sm font-semibold px-4 py-1.5 rounded-full mb-6 border border-primary-100">
              <span className="w-2 h-2 bg-primary-500 rounded-full animate-pulse" />
              Trusted by 50,000+ patients
            </motion.span>

            <motion.h1 variants={fadeUp} className="text-5xl sm:text-6xl lg:text-7xl font-extrabold text-gray-900 leading-[1.1] tracking-tight mb-6">
              Healthcare at{" "}
              <span className="text-gradient">Your Fingertips</span>
            </motion.h1>

            <motion.p variants={fadeUp} className="text-xl text-gray-500 max-w-2xl leading-relaxed mb-10">
              Book appointments with top-rated doctors, get real-time confirmations,
              and manage your health — all in one beautiful platform.
            </motion.p>

            <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-4 items-center">
              <Link to="/register" className="btn-primary text-base px-8 py-3.5 shadow-blue-glow">
                Book Your First Appointment
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link to="/login" className="btn-secondary text-base px-8 py-3.5">
                Sign In
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Stats */}
      <section className="bg-gray-900 py-10">
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-8">
          {STATS.map((s) => (
            <div key={s.label} className="text-center">
              <p className="text-3xl font-extrabold text-white">{s.value}</p>
              <p className="text-sm text-gray-400 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">Everything you need for better care</h2>
            <p className="text-gray-500 text-lg max-w-2xl mx-auto">
              A complete healthcare management platform designed for patients and doctors.
            </p>
          </div>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={stagger} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map(({ icon: Icon, title, color, desc }) => (
              <motion.div key={title} variants={fadeUp} className="card-hover p-6">
                <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center mb-4`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Specializations */}
      <section className="py-20 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Browse by Specialization</h2>
            <p className="text-gray-500">Find the specialist that's right for you</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {SPECIALIZATIONS.map(({ icon: Icon, label, color }) => (
              <Link key={label + color} to={`/register`} className="card-hover p-5 flex flex-col items-center gap-3 text-center group">
                <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <Icon className="w-6 h-6" />
                </div>
                <span className="text-sm font-medium text-gray-700">{label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">How MediBook Works</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-8 relative">
            <div className="hidden sm:block absolute top-8 left-1/3 right-1/3 h-0.5 bg-gradient-to-r from-primary-200 to-primary-400" />
            {[
              { step: "1", title: "Create Account",     desc: "Sign up as a patient for free in under a minute." },
              { step: "2", title: "Find Your Doctor",   desc: "Search by specialization, location, or name and check availability." },
              { step: "3", title: "Book & Confirm",     desc: "Pick your preferred slot and receive instant confirmation." },
            ].map(({ step, title, desc }) => (
              <div key={step} className="flex flex-col items-center text-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-primary-600 text-white text-2xl font-bold flex items-center justify-center shadow-blue-glow relative z-10">
                  {step}
                </div>
                <h3 className="font-semibold text-gray-900">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto bg-gradient-medical rounded-3xl p-12 text-center shadow-xl">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Ready to take control of your health?</h2>
          <p className="text-blue-100 mb-8 text-lg">Join thousands of patients who trust MediBook for their healthcare needs.</p>
          <Link to="/register" className="inline-flex items-center gap-2 bg-white text-primary-700 font-semibold px-8 py-3.5 rounded-xl hover:bg-blue-50 transition-colors shadow-lg text-base">
            Start for Free <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-10 px-4 text-center">
        <div className="flex items-center justify-center gap-2 mb-4">
          <Stethoscope className="w-5 h-5 text-primary-400" />
          <span className="text-white font-semibold">MediBook</span>
        </div>
        <p className="text-sm">© {new Date().getFullYear()} MediBook. Built for healthcare professionals and patients.</p>
      </footer>
    </div>
  );
}