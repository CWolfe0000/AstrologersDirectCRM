import { HomeBody, HomeHero } from "@/components/marketing/home";
import { SiteHeader } from "@/components/site-chrome";

export default function Home() {
  return (
    <>
      <div className="bg-night text-cream">
        <SiteHeader dark />
        <HomeHero />
      </div>
      <HomeBody />
    </>
  );
}
