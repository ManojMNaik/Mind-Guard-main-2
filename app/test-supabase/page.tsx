import { createSupabaseClient } from '@/lib/supabase'

export default async function TestSupabasePage() {
  const supabase = createSupabaseClient()
  
  try {
    // Test basic connection
    const { data, error } = await supabase
      .from('companions')
      .select('*')
      .limit(1)
    
    if (error) {
      return (
        <div className="p-8">
          <h1 className="text-2xl font-bold text-red-600 mb-4">❌ Supabase Connection Failed</h1>
          <div className="bg-red-50 p-4 rounded-lg">
            <p className="text-red-800 font-semibold">Error: {error.message}</p>
            <p className="text-red-700 mt-2">Code: {error.code}</p>
            <p className="text-red-700">Details: {error.details}</p>
          </div>
        </div>
      )
    }
    
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold text-green-600 mb-4">✅ Supabase Connection Successful!</h1>
        <div className="bg-green-50 p-4 rounded-lg">
          <p className="text-green-800 font-semibold">Connection established successfully!</p>
          <p className="text-green-700 mt-2">Data returned: {JSON.stringify(data, null, 2)}</p>
        </div>
      </div>
    )
    
  } catch (err) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold text-red-600 mb-4">❌ Unexpected Error</h1>
        <div className="bg-red-50 p-4 rounded-lg">
          <p className="text-red-800 font-semibold">Error: {err instanceof Error ? err.message : 'Unknown error'}</p>
        </div>
      </div>
    )
  }
}
