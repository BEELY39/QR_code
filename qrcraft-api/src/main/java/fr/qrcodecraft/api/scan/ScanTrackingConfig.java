package fr.qrcodecraft.api.scan;

import java.util.concurrent.ThreadPoolExecutor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Exécuteur asynchrone dédié à l'enregistrement des scans (Ticket 16.3).
 *
 * <p>Strictement borné ({@code maxPoolSize = 2}, file de {@code 500}, {@code DiscardPolicy})
 * pour ne jamais saturer le pool HikariCP (plafonné à 5 connexions sur PostgreSQL mutualisé)
 * ni la RAM du conteneur lors d'un pic ou d'un rafale de trafic.
 */
@Configuration(proxyBeanMethods = false)
@EnableAsync
public class ScanTrackingConfig {

	public static final String EXECUTOR_BEAN = "scanTrackingExecutor";

	@Bean(name = EXECUTOR_BEAN)
	ThreadPoolTaskExecutor scanTrackingExecutor() {
		ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
		executor.setCorePoolSize(1);
		executor.setMaxPoolSize(2);
		executor.setQueueCapacity(500);
		executor.setThreadNamePrefix("scan-track-");
		executor.setRejectedExecutionHandler(new ThreadPoolExecutor.DiscardPolicy());
		executor.setWaitForTasksToCompleteOnShutdown(true);
		executor.setAwaitTerminationSeconds(5);
		executor.initialize();
		return executor;
	}

}
