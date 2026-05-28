import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { GraduationCap, Loader2, Mail, Lock, ArrowRight } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
    } else {
      navigate('/dashboard');
    }
    setLoading(false);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex items-center justify-center bg-slate-950 font-sans relative">
      
      {/* Immersive Animated Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-violet-600/30 blur-[120px] mix-blend-screen animate-pulse duration-10000" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-blue-600/20 blur-[120px] mix-blend-screen" />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.15] mix-blend-overlay"></div>
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]"></div>
      </div>

      {/* Central Card */}
      <div className="w-full max-w-lg z-10 p-6">
        <div className="bg-white/10 backdrop-blur-2xl border border-white/20 p-8 sm:p-12 rounded-[2rem] shadow-2xl relative overflow-hidden">
          
          {/* Subtle top reflection */}
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"></div>

          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center p-4 bg-white/10 rounded-2xl mb-6 ring-1 ring-white/20 shadow-lg backdrop-blur-md">
              <GraduationCap className="w-10 h-10 text-violet-300" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white mb-2">
              Revision IA
            </h1>
            <p className="text-slate-300">
              {t('login.subtitle')}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            {error && (
              <div className="bg-red-500/20 border border-red-500/30 text-red-200 p-4 rounded-xl text-sm flex items-center gap-3 backdrop-blur-md">
                <div className="w-2 h-2 rounded-full bg-red-400"></div>
                {error}
              </div>
            )}
            
            <div className="space-y-3">
              <Label htmlFor="email" className="text-sm font-medium text-slate-200">
                {t('login.email')}
              </Label>
              <div className="relative group">
                <Mail className="absolute left-4 top-4 h-5 w-5 text-slate-400 group-focus-within:text-violet-300 transition-colors" />
                <Input 
                  id="email" 
                  type="email" 
                  placeholder={t('login.email_placeholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="pl-12 py-7 bg-black/20 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-violet-500/50 focus-visible:border-violet-500/50 rounded-xl transition-all shadow-inner"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium text-slate-200">
                  {t('login.password')}
                </Label>
                <a href="#" className="text-sm font-medium text-violet-300 hover:text-violet-200 transition-colors">
                  {t('login.forgot_password')}
                </a>
              </div>
              <div className="relative group">
                <Lock className="absolute left-4 top-4 h-5 w-5 text-slate-400 group-focus-within:text-violet-300 transition-colors" />
                <Input 
                  id="password" 
                  type="password"
                  placeholder={t('login.password_placeholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pl-12 py-7 bg-black/20 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-violet-500/50 focus-visible:border-violet-500/50 rounded-xl transition-all shadow-inner"
                />
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full bg-violet-600 hover:bg-violet-500 text-white py-7 rounded-xl text-base font-semibold shadow-[0_0_20px_rgba(139,92,246,0.3)] hover:shadow-[0_0_30px_rgba(139,92,246,0.5)] transition-all duration-300 flex items-center justify-center gap-2 group mt-2"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t('login.signing_in')}
                </>
              ) : (
                <>
                  {t('login.sign_in')}
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </Button>
          </form>

        </div>
      </div>
    </div>
  );
}
