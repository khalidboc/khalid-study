import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BookOpenCheck, BrainCircuit, CalendarCheck, ChartNoAxesCombined, GraduationCap, Layers3, Sparkles, Target, UploadCloud, CheckCircle2, ArrowRight } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export default async function Home() {
  let signedIn = false;
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    signedIn = Boolean(user);
  } catch {
    // Keep the public landing page available while the database is unavailable or unconfigured.
  }
  if (signedIn) redirect('/dashboard');

  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link href="/" className="brand landing-brand"><span className="brand-mark">✿</span><span>Khalid Study</span></Link>
        <nav aria-label="Main navigation" className="landing-nav-links"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#learners">Who it’s for</a></nav>
        <div className="landing-actions"><Link href="/login" className="landing-login">Sign in</Link><Link href="/register" className="btn">Get started <ArrowRight size={16}/></Link></div>
      </header>
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="landing-pill"><Sparkles size={14}/> YOUR ALL-IN-ONE LEARNING SPACE</div>
          <h1>Study with purpose.<br/><span>Grow with confidence.</span></h1>
          <p>Bring your subjects, notes, study plans and AI-powered learning tools together. Build better habits, understand more and see your progress clearly.</p>
          <div className="landing-hero-actions"><Link href="/register" className="btn landing-primary">Create your free account <ArrowRight size={17}/></Link><Link href="/login" className="landing-secondary">I already have an account</Link></div>
          <div className="landing-trust"><span><CheckCircle2 size={15}/> Made for real learning</span><span><CheckCircle2 size={15}/> Secondary & university levels</span></div>
        </div>
        <div className="landing-preview" aria-label="Illustration of the Khalid Study dashboard">
          <div className="preview-window"><div className="preview-top"><span/><span/><span/><b>Khalid Study</b></div><div className="preview-content"><div className="preview-greeting"><small>YOUR STUDY SPACE</small><strong>Welcome back, learner 👋</strong><span>Make today count, one step at a time.</span></div><div className="preview-stats"><div><BookOpenCheck/><b>06</b><small>Subjects</small></div><div><Target/><b>82%</b><small>Weekly goal</small></div><div><CalendarCheck/><b>04</b><small>Study sessions</small></div></div><div className="preview-task"><div><small>UP NEXT</small><b>Introduction to Biology</b><span>Practice your understanding</span></div><div className="preview-play"><ArrowRight/></div></div><div className="preview-progress"><span>Weekly study progress</span><b>72%</b><i><em/></i></div></div></div><div className="preview-float float-one"><BrainCircuit size={18}/><span><b>Learn actively</b><small>Quiz & flashcards</small></span></div><div className="preview-float float-two"><ChartNoAxesCombined size={18}/><span><b>Track your growth</b><small>Progress at a glance</small></span></div>
        </div>
      </section>
      <section className="landing-proof"><div><strong>One organised space</strong><span>Everything you need to study, in one place.</span></div><div><strong>Active learning</strong><span>Practise, recall and check your understanding.</span></div><div><strong>Visible progress</strong><span>Build consistency and celebrate improvement.</span></div></section>
      <section className="landing-section" id="features"><div className="landing-section-heading"><div className="eyebrow">BUILT AROUND YOUR LEARNING</div><h2>More than a place to keep notes.</h2><p>Useful tools that work together to make studying easier to organise and more engaging.</p></div><div className="landing-feature-grid"><article><span className="feature-icon lilac"><BookOpenCheck/></span><h3>Organise your subjects</h3><p>Keep courses, school subjects and learning materials in one clear workspace.</p></article><article><span className="feature-icon mint"><BrainCircuit/></span><h3>Learn actively with AI</h3><p>Turn your study materials into summaries and interactive practice questions.</p></article><article><span className="feature-icon peach"><Layers3/></span><h3>Practise and remember</h3><p>Use flashcards and quizzes to test recall, understand mistakes and revise.</p></article><article><span className="feature-icon blue"><UploadCloud/></span><h3>Keep resources together</h3><p>Upload and organise learning files alongside the work they support.</p></article><article><span className="feature-icon yellow"><CalendarCheck/></span><h3>Plan your study time</h3><p>Bring tasks, deadlines, timetables and study sessions into view.</p></article><article><span className="feature-icon rose"><ChartNoAxesCombined/></span><h3>See your progress</h3><p>Review your activity and understand where to focus your next effort.</p></article></div></section>
      <section className="landing-audience" id="learners"><div><div className="eyebrow">FOR EVERY STAGE OF LEARNING</div><h2>A study space that grows with you.</h2><p>Whether you are preparing for secondary-school exams or managing university courses, choose the level and subjects that match your learning journey.</p><Link href="/register" className="btn">Start learning <ArrowRight size={16}/></Link></div><div className="audience-cards"><article><GraduationCap size={24}/><h3>Secondary school</h3><p>Clear explanations, subject organisation and practice suited to your class level.</p></article><article><BookOpenCheck size={24}/><h3>University</h3><p>Course organisation, assignments, academic planning and focused revision.</p></article></div></section>
      <section className="landing-bottom" id="how-it-works"><div><div className="eyebrow">YOUR NEXT STEP STARTS HERE</div><h2>Make your study time count.</h2><p>Create an account, organise your learning and start building a routine that works for you.</p></div><Link href="/register" className="btn landing-primary">Get started for free <ArrowRight size={17}/></Link></section>
      <footer className="landing-footer"><Link href="/" className="brand"><span className="brand-mark">✿</span>Khalid Study</Link><span>Plan smarter. Learn better. Achieve more.</span><div><Link href="/login">Sign in</Link><Link href="/register">Create account</Link></div></footer>
    </main>
  );
}
