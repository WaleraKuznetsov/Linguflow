import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/LanguageContext';

const ConfirmContext = createContext(null);

export const useConfirm = () => {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within ConfirmProvider');
  return context;
};

export const ConfirmProvider = ({ children }) => {
  const { t } = useLanguage();
  const [options, setOptions] = useState(null);
  const resolverRef = useRef(null);

  const close = useCallback((value) => {
    setOptions(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(value);
  }, []);

  const confirm = useCallback((nextOptions = {}) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setOptions({
        title: t('confirm.title'),
        description: '',
        confirmLabel: t('common.delete'),
        cancelLabel: t('common.cancel'),
        ...nextOptions,
      });
    });
  }, [t]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog open={Boolean(options)} onOpenChange={(open) => !open && close(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <AlertTriangle size={24} />
            </div>
            <DialogTitle className="text-xl font-black tracking-tight">
              {options?.title}
            </DialogTitle>
            {options?.description && (
              <DialogDescription className="text-sm font-medium leading-relaxed">
                {options.description}
              </DialogDescription>
            )}
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => close(false)}
              className="h-11 rounded-xl font-bold transition-all hover:bg-accent"
            >
              {options?.cancelLabel}
            </Button>
            <Button
              variant="destructive"
              onClick={() => close(true)}
              className="h-11 rounded-xl font-bold transition-all hover:shadow-md active:scale-[0.98]"
            >
              {options?.confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  );
};
