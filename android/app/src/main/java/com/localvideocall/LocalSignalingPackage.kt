package com.localvideocall

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager

class LocalSignalingPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext) = listOf<NativeModule>(LocalSignalingModule(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
