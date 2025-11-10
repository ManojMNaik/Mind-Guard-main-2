'use server';

import {auth} from "@clerk/nextjs/server";
import {createSupabaseClient} from "@/lib/supabase";
import { revalidatePath } from "next/cache";

export const createCompanion = async (formData: CreateCompanion) => {
    const { userId: author } = await auth();
    const supabase = createSupabaseClient();

    const { language, ...insertable } = formData as any;

    const { data, error } = await supabase
        .from('companions')
        .insert({...insertable, author })
        .select();

    if(error || !data) throw new Error(error?.message || 'Failed to create a companion');

    return data[0];
}

export const getAllCompanions = async ({ limit = 10, page = 1, subject, topic }: GetAllCompanions) => {
    try {
        const supabase = createSupabaseClient();

        let query = supabase.from('companions').select();

        if(subject && topic) {
            query = query.ilike('subject', `%${subject}%`)
                .or(`topic.ilike.%${topic}%,name.ilike.%${topic}%`)
        } else if(subject) {
            query = query.ilike('subject', `%${subject}%`)
        } else if(topic) {
            query = query.or(`topic.ilike.%${topic}%,name.ilike.%${topic}%`)
        }

        query = query.range((page - 1) * limit, page * limit - 1);

        const { data: companions, error } = await query;

        if(error) {
            console.error('getAllCompanions error:', error.message);
            return [] as any[];
        }

        return companions ?? [];
    } catch (err) {
        console.error('getAllCompanions failed (Supabase paused or network?):', err);
        return [] as any[];
    }
}

export const getCompanion = async (id: string) => {
    const supabase = createSupabaseClient();

    const { data, error } = await supabase
        .from('companions')
        .select()
        .eq('id', id);

    if(error) return console.log(error);

    return data[0];
}

export const addToSessionHistory = async (companionId: string) => {
    const { userId } = await auth();
    const supabase = createSupabaseClient();
    const { data, error } = await supabase.from('session_history')
        .insert({
            companion_id: companionId,
            user_id: userId,
        })

    if(error) throw new Error(error.message);

    return data;
}

export const getRecentSessions = async (limit = 10) => {
    try {
        const supabase = createSupabaseClient();
        const { data, error } = await supabase
            .from('session_history')
            .select(`companions:companion_id (*)`)
            .order('created_at', { ascending: false })
            .limit(limit)

        if(error) {
            console.error('getRecentSessions error:', error.message);
            return [] as any[];
        }

        const rows: Array<{ companions: { id: string } & Record<string, any> } > = (data ?? []) as any;
        const companionList = rows.map((r) => r.companions);
        const uniqueCompanions = companionList.filter((companion, index, self) =>
            index === self.findIndex((c) => c.id === companion.id)
        );

        return uniqueCompanions;
    } catch (err) {
        console.error('getRecentSessions failed (Supabase paused or network?):', err);
        return [] as any[];
    }
}

export const getUserSessions = async (userId: string, limit = 10) => {
    try {
        const supabase = createSupabaseClient();
        const { data, error } = await supabase
            .from('session_history')
            .select(`companions:companion_id (*)`)
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(limit)

        if(error) {
            console.error('getUserSessions error:', error.message);
            return [] as any[];
        }

        const rows: Array<{ companions: { id: string } & Record<string, any> } > = (data ?? []) as any;
        const companionList = rows.map((r) => r.companions);
        const uniqueCompanions = companionList.filter((companion, index, self) =>
            index === self.findIndex((c) => c.id === companion.id)
        );

        return uniqueCompanions;
    } catch (err) {
        console.error('getUserSessions failed (Supabase paused or network?):', err);
        return [] as any[];
    }
}

export const getUserCompanions = async (userId: string) => {
    try {
        const supabase = createSupabaseClient();
        const { data, error } = await supabase
            .from('companions')
            .select()
            .eq('author', userId)

        if(error) {
            console.error('getUserCompanions error:', error.message);
            return [] as any[];
        }

        return data ?? [];
    } catch (err) {
        console.error('getUserCompanions failed (Supabase paused or network?):', err);
        return [] as any[];
    }
}

export const newCompanionPermissions = async () => {
    const { userId, has } = await auth();
    const supabase = createSupabaseClient();

    // Increased default limit for free users
    let limit = 20;

    try {
        if (has && has({ plan: 'pro' })) {
            return true; // Pro users have unlimited
        } else if (has && has({ feature: "3_companion_limit" })) {
            limit = 3;
        } else if (has && has({ feature: "10_companion_limit" })) {
            limit = 10;
        }
    } catch (err) {
        // If checking subscription fails, fall back to default limit
        console.warn('Subscription check failed; using default limit', err);
    }

    try {
        const { count, error } = await supabase
            .from('companions')
            .select('id', { count: 'exact', head: true })
            .eq('author', userId);

        if (error) {
            console.warn('Counting companions failed; allowing creation', error.message);
            return true; // Do not block creation on errors
        }

        const companionCount = count ?? 0;
        return companionCount < limit;
    } catch (err) {
        console.warn('Failed to evaluate companion limit; allowing creation', err);
        return true; // Be permissive on unexpected failures
    }
}

// Bookmarks
export const addBookmark = async (companionId: string, path: string) => {
  const { userId } = await auth();
  if (!userId) return;
  const supabase = createSupabaseClient();
  const { data, error } = await supabase.from("bookmarks").insert({
    companion_id: companionId,
    user_id: userId,
  });
  if (error) {
    throw new Error(error.message);
  }
  // Revalidate the path to force a re-render of the page

  revalidatePath(path);
  return data;
};

export const removeBookmark = async (companionId: string, path: string) => {
  const { userId } = await auth();
  if (!userId) return;
  const supabase = createSupabaseClient();
  const { data, error } = await supabase
    .from("bookmarks")
    .delete()
    .eq("companion_id", companionId)
    .eq("user_id", userId);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath(path);
  return data;
};

// It's almost the same as getUserCompanions, but it's for the bookmarked companions
export const getBookmarkedCompanions = async (userId: string) => {
  try {
    const supabase = createSupabaseClient();
    const { data, error } = await supabase
      .from("bookmarks")
      .select(`companions:companion_id (*)`) // Notice the (*) to get all the companion data
      .eq("user_id", userId);
    if (error) {
      console.error('getBookmarkedCompanions error:', error.message);
      return [] as any[];
    }
    const rows: Array<{ companions: { id: string } & Record<string, any> } > = (data ?? []) as any;
    // We don't need the bookmarks data, so we return only the companions
    const companionList = rows.map((r) => r.companions);
    return companionList;
  } catch (err) {
    console.error('getBookmarkedCompanions failed (Supabase paused or network?):', err);
    return [] as any[];
  }
};
