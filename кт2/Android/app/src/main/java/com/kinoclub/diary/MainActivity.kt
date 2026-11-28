package com.kinoclub.diary

import android.os.Bundle
import android.view.inputmethod.InputMethodManager
import androidx.core.os.bundleOf
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import androidx.fragment.app.FragmentManager

class MainActivity : FragmentActivity() {
    val diary by lazy { Diary(this) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val container = FragmentContainerView(this).apply {
            id = R.id.screen_container
            setBackgroundColor(canvasColor)
        }
        ViewCompat.setOnApplyWindowInsetsListener(container) { view, insets ->
            val padding = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            view.setPadding(padding.left, padding.top, padding.right, padding.bottom)
            insets
        }
        setContentView(container)
        if (savedInstanceState == null) show(HomeScreen(), root = true)
    }

    fun show(screen: DiaryScreen, movie: Movie? = null, root: Boolean = false) {
        if (supportFragmentManager.isStateSaved) return
        currentFocus?.let { getSystemService(InputMethodManager::class.java)?.hideSoftInputFromWindow(it.windowToken, 0) }
        if (movie != null) screen.arguments = bundleOf("movie" to movie.id)
        if (root && supportFragmentManager.findFragmentById(R.id.screen_container)?.javaClass == screen.javaClass) return
        if (root) supportFragmentManager.popBackStackImmediate(null, FragmentManager.POP_BACK_STACK_INCLUSIVE)
        val transaction = supportFragmentManager.beginTransaction()
            .setReorderingAllowed(true)
            .replace(R.id.screen_container, screen)
        if (!root) transaction.addToBackStack(null)
        transaction.commit()
    }
}
