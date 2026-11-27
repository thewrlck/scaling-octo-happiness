import { HomeContent } from "../[locale]/page";
import { siteConfig } from "@/config/site";

export default function DefaultEnglishEntryPage() {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html:
            `try{if(localStorage.getItem("satsagency-locale")==="it")window.location.replace(${JSON.stringify(`${siteConfig.basePath}/it/`)})}catch{}`,
        }}
      />
      <HomeContent locale="en" />
    </>
  );
}
