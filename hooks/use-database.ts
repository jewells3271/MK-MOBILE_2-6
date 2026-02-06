import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { initDatabase, initDefaultMemory } from "@/lib/database";

export function useDatabase() {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    async function setup() {
      try {
        // Skip database initialization on web platform
        if (Platform.OS === "web") {
          console.log("[Database] Skipping initialization on web platform");
          setIsReady(true);
          return;
        }
        
        initDatabase();
        initDefaultMemory();
        setIsReady(true);
      } catch (err) {
        console.error("Database setup error:", err);
        setError(err as Error);
      }
    }

    setup();
  }, []);

  return { isReady, error };
}
