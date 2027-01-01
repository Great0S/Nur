package studio.nurway.sakina

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(SakinaTtsPlugin::class.java)
        registerPlugin(SakinaOrtTtsPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
