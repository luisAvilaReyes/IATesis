import { NavLink, useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import {
  LayoutDashboard, FolderUp, FileSearch, BarChart3,
  Shield, Users, FileStack, GraduationCap,
  LogOut, ChevronDown, BookOpen, User
} from "lucide-react"
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarSeparator,
} from "@/components/ui/sidebar"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useAuth } from "@/hooks/useAuth"
import { cn } from "@/lib/utils"

type NavItem = { titleKey: string; url: string; icon: React.ElementType }

const studentNav: NavItem[] = [
  { titleKey: "nav.dashboard",   url: "/dashboard", icon: LayoutDashboard },
  { titleKey: "nav.my_advances", url: "/advances",  icon: FolderUp },
]

const advisorNav: NavItem[] = [
  { titleKey: "nav.dashboard",           url: "/dashboard",  icon: LayoutDashboard },
  { titleKey: "nav.advances",            url: "/advances",   icon: FolderUp },
  { titleKey: "nav.individual_review",   url: "/advances",   icon: FileSearch },
  { titleKey: "nav.bulk_review",         url: "/bulk-review",icon: FileStack },
  { titleKey: "nav.stats",              url: "/stats",      icon: BarChart3 },
]

const coordinatorNav: NavItem[] = [
  { titleKey: "nav.dashboard",          url: "/dashboard",       icon: LayoutDashboard },
  { titleKey: "nav.advances",           url: "/advances",        icon: FolderUp },
  { titleKey: "nav.templates",          url: "/templates",       icon: BookOpen },
  { titleKey: "nav.bulk_review",        url: "/bulk-review",     icon: FileStack },
  { titleKey: "nav.reports",            url: "/reports",         icon: BarChart3 },
  { titleKey: "nav.plagiarism",         url: "/plagiarism",      icon: Shield },
  { titleKey: "nav.stats",             url: "/stats",           icon: BarChart3 },
  { titleKey: "nav.users",             url: "/admin",           icon: Users },
]

export function AppSidebar() {
  const { user, role, signOut } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const navItems =
    role === "asesor"      ? advisorNav :
    role === "coordinador" || role === "admin" ? coordinatorNav :
    studentNav

  const initials = user?.email?.slice(0, 2).toUpperCase() ?? "IA"

  const handleSignOut = async () => {
    await signOut()
    navigate("/login")
  }

  return (
    <Sidebar collapsible="icon">

      {/* ── Header ── */}
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <NavLink to="/dashboard" className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 shrink-0">
                  <GraduationCap className="h-4 w-4 text-white" />
                </div>
                <div className="flex flex-col leading-tight">
                  <span className="font-semibold text-sm">Revision IA</span>
                  <span className="text-xs text-muted-foreground">
                    {t(`roles.${role ?? "estudiante"}`)}
                  </span>
                </div>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      {/* ── Nav Items ── */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('nav.navigation')}</SidebarGroupLabel>
          <SidebarMenu>
            {navItems.map((item) => (
              <SidebarMenuItem key={item.titleKey}>
                <NavLink to={item.url} end>
                  {({ isActive }) => (
                    <SidebarMenuButton
                      tooltip={t(item.titleKey)}
                      className={cn(isActive && "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300 font-medium")}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span>{t(item.titleKey)}</span>
                    </SidebarMenuButton>
                  )}
                </NavLink>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        <SidebarSeparator />

      </SidebarContent>

      {/* ── Footer / User ── */}
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="w-full" asChild>
                  <div>
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarFallback className="bg-violet-100 dark:bg-violet-900 text-violet-700 dark:text-violet-300 text-xs font-bold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col leading-tight overflow-hidden min-w-0 text-left">
                      <span className="text-sm font-medium truncate">{user?.email}</span>
                      <span className="text-xs text-muted-foreground">{t(`roles.${role ?? "estudiante"}`)}</span>
                    </div>
                    <ChevronDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />
                  </div>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" className="w-[--radix-popper-anchor-width]">
                <DropdownMenuItem className="cursor-pointer" onClick={() => navigate('/profile')}>
                  <User className="mr-2 h-4 w-4" />
                  {t('nav.my_profile')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-red-500 focus:text-red-500 cursor-pointer"
                  onClick={handleSignOut}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  {t('nav.sign_out')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

    </Sidebar>
  )
}
