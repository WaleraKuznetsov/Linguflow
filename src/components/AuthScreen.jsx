import { useState } from 'react';
import { BookOpen, Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { FormInput } from '@/components/ui/form-input';
import { PasswordInput } from '@/components/ui/password-input';
import { Alert } from '@/components/ui/alert';

const validateEmail = (email, t) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) return t('auth.emailRequired');
  if (!re.test(email)) return t('auth.emailInvalid');
  return '';
};

const validatePassword = (password, t) => {
  if (!password) return t('auth.passwordRequired');
  if (password.length < 6) return t('auth.passwordHint');
  return '';
};

const validateName = (name, t) => {
  if (!name?.trim()) return t('auth.nameRequired');
  if (name.trim().length < 2) return t('auth.nameMin');
  return '';
};

const AuthScreen = () => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    inviteCode: '',
  });
  const [errors, setErrors] = useState({});
  
  const { signIn, signUp } = useAuth();
  const { t } = useLanguage();

  const handleChange = (field) => (e) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
    setAlert(null);
  };

  const validate = () => {
    const newErrors = {};
    if (isRegistering) {
      newErrors.name = validateName(form.name, t);
    }
    newErrors.email = validateEmail(form.email, t);
    newErrors.password = validatePassword(form.password, t);
    
    setErrors(newErrors);
    return !Object.values(newErrors).some(Boolean);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert(null);
    
    if (!validate()) return;
    
    setLoading(true);
    
    try {
      if (isRegistering) {
        const { error } = await signUp({
          email: form.email,
          password: form.password,
          name: form.name.trim(),
          role: form.role,
          inviteCode: form.inviteCode,
        });

        if (error) {
          setAlert({ type: 'error', message: error });
        } else {
          setAlert({ type: 'success', message: t('auth.registrationSuccess') });
        }
      } else {
        const { error } = await signIn(form.email, form.password);
        if (error) setAlert({ type: 'error', message: error });
      }
    } catch {
      setAlert({ type: 'error', message: t('auth.genericError') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 font-sans">
      <div className="w-full max-w-md animate-in fade-in zoom-in duration-500">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary-gradient rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl transform hover:scale-105 transition-transform duration-300">
            <BookOpen className="text-primary-foreground w-10 h-10" strokeWidth={2.5} />
          </div>
          <h1 className="text-5xl font-black text-foreground tracking-tight">
            LinguFlow
          </h1>
          <p className="text-muted-foreground mt-3 font-medium text-lg">
            {isRegistering ? t('auth.registerTitle') : t('auth.loginTitle')}
          </p>
        </div>

        {alert && (
          <Alert 
            variant={alert.type} 
            className="mb-6"
          >
            {alert.message}
          </Alert>
        )}

        <Card className="shadow-2xl">
          <form onSubmit={handleSubmit}>
            <CardContent className="p-8 space-y-5">
              {isRegistering && (
                <>
                  <FormInput
                    label={t('auth.name')}
                    icon={User}
                    placeholder={t('auth.namePlaceholder')}
                    value={form.name}
                    onChange={handleChange('name')}
                    error={errors.name}
                    autoComplete="name"
                  />

                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-foreground">
                      {t('auth.role')}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'student', label: t('common.student') },
                        { id: 'teacher', label: t('common.teacher') },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, role: item.id }))
                          }
                          className={`h-11 rounded-lg border-2 text-sm font-bold transition-all ${
                            form.role === item.id
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-border text-muted-foreground hover:border-primary/50'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {form.role === 'teacher' && (
                    <FormInput
                      label={t('auth.invite')}
                      icon={Lock}
                      placeholder={t('auth.invitePlaceholder')}
                      value={form.inviteCode}
                      onChange={handleChange('inviteCode')}
                      autoComplete="off"
                    />
                  )}
                </>
              )}
              
              <FormInput
                label={t('auth.email')}
                icon={Mail}
                type="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={handleChange('email')}
                error={errors.email}
                autoComplete="email"
              />
              
              <PasswordInput
                label={t('auth.password')}
                placeholder={isRegistering ? t('auth.passwordHint') : t('auth.enterPassword')}
                value={form.password}
                onChange={handleChange('password')}
                error={errors.password}
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
              />

              {!isRegistering && (
                <p className="rounded-xl bg-muted/60 px-3 py-2 text-xs font-medium text-muted-foreground">
                  {t('auth.forgotHint')}
                </p>
              )}

              <Button 
                type="submit" 
                disabled={loading}
                className="w-full h-12 rounded-xl font-bold text-base bg-primary-gradient text-primary-foreground shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:brightness-105 active:translate-y-0 active:scale-[0.99] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    {isRegistering ? t('auth.register') : t('auth.login')}
                    {!loading && <ArrowRight className="w-5 h-5 ml-2" />}
                  </>
                )}
              </Button>

            </CardContent>
            
            <CardFooter className="flex justify-center pb-8 pt-2">
              <Button 
                type="button"
                variant="ghost" 
                onClick={() => {
                  setIsRegistering(!isRegistering);
                  setErrors({});
                  setAlert(null);
                }}
                className="text-muted-foreground font-semibold hover:text-primary transition-colors"
              >
                {isRegistering ? t('auth.haveAccount') : t('auth.noAccount')}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <div className="mt-6 rounded-xl border border-border bg-card/60 p-4 text-center text-xs font-medium text-muted-foreground">
          <p className="font-bold text-foreground mb-1">{t('auth.demo')}</p>
          <p>{t('common.student')}: student@linguflow.local / student123</p>
          <p>{t('common.teacher')}: teacher@linguflow.local / teacher123</p>
        </div>
      </div>
    </div>
  );
};

export default AuthScreen;
