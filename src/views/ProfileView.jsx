import { GraduationCap, Settings, Trophy, UserRound } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl } from '@/components/EditProfileDialog';
import { useLanguage } from '@/context/LanguageContext';

export default function ProfileView({ user, profile, onEditProfile, onAchievements }) {
  const { t } = useLanguage();
  const avatarUrl = getAvatarUrl(user?.email, profile?.avatar_style || 'initials');
  const name =
    profile?.username || profile?.name || user?.name || user?.email?.split('@')[0];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-md mx-auto">
      <Card className="text-center">
        <CardContent className="py-10">
          <Avatar className="w-24 h-24 mx-auto mb-6">
            <AvatarImage src={avatarUrl} />
            <AvatarFallback className="bg-primary text-primary-foreground text-3xl font-black">
              {(name || user?.email)?.[0]?.toUpperCase()}
            </AvatarFallback>
          </Avatar>

          <h2 className="text-2xl font-black text-foreground mb-2">{name}</h2>
          <p className="text-muted-foreground font-medium mb-3">{user?.email}</p>

          <Badge
            variant={user?.role === 'teacher' ? 'default' : 'secondary'}
            className="font-bold px-4 py-1.5"
          >
            {user?.role === 'teacher' ? (
              <><GraduationCap size={14} className="mr-1.5" /> {t('common.teacher')}</>
            ) : (
              <><UserRound size={14} className="mr-1.5" /> {t('common.student')}</>
            )}
          </Badge>

          <div className="mt-8 space-y-3">
            <Button
              onClick={onEditProfile}
              variant="outline"
              className="w-full h-12 rounded-xl font-semibold hover:bg-accent"
            >
              <Settings size={18} className="mr-2" />
              {t('profile.edit')}
            </Button>
            <Button
              onClick={onAchievements}
              variant="outline"
              className="w-full h-12 rounded-xl font-semibold hover:bg-accent"
            >
              <Trophy size={18} className="mr-2" />
              {t('profile.achievements')}
            </Button>
          </div>

          <div className="mt-8 rounded-xl bg-accent/60 p-4 text-left text-sm text-muted-foreground font-medium">
            <p className="font-black text-foreground mb-1">{t('profile.localMode')}</p>
            {t('profile.localDesc')}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
