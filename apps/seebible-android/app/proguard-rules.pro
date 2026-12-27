-dontobfuscate
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-keep class me.askbible.seebible.NativeBridge { *; }
-keep class me.askbible.seebible.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
